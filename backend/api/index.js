const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();

// Middleware
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '10mb' }));

// Environment variables
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://finconsultingtech_db_user:moKD5cPTkRaOSOCZ@cluster0.n0dtsml.mongodb.net/grouplunch?retryWrites=true&w=majority&appName=Cluster0';
const JWT_SECRET = process.env.JWT_SECRET || 'lunchsync_jwt_secret_key_2024';

// MongoDB Connection with caching for serverless
let cachedDb = null;

async function connectToDatabase() {
  if (cachedDb && mongoose.connection.readyState === 1) {
    return cachedDb;
  }
  
  try {
    await mongoose.connect(MONGODB_URI, {
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    cachedDb = mongoose.connection;
    console.log('✅ Connected to MongoDB Atlas');
    return cachedDb;
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    throw error;
  }
}

// ============== SCHEMAS ==============

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true },
  company: { type: String, required: true },
  foodPreference: { type: String, default: 'No Preference' },
  radius: { type: Number, default: 1.5, min: 0.5, max: 5 },
  photo: { type: String, default: null },
  groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', default: null },
  addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  visitHistory: [{
    restaurant: String,
    cuisine: String,
    date: { type: Date, default: Date.now },
    address: String,
    rating: Number
  }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const groupSchema = new mongoose.Schema({
  name: { type: String, required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  weeklyResult: {
    week: Number,
    year: Number,
    restaurant: {
      name: String,
      cuisine: String,
      rating: Number,
      distance: Number,
      address: String,
      lat: Number,
      lng: Number,
      priceLevel: Number
    }
  },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Prevent model recompilation in serverless
const User = mongoose.models.User || mongoose.model('User', userSchema);
const Group = mongoose.models.Group || mongoose.model('Group', groupSchema);

// ============== MIDDLEWARE ==============

const authMiddleware = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }
    
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }
    
    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// ============== HELPER FUNCTIONS ==============

const getWeekNumber = (date) => {
  const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
  const pastDaysOfYear = (date - firstDayOfYear) / 86400000;
  return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
};

const mockRestaurants = [
  { name: "The Golden Spoon", cuisine: "Italian", rating: 4.5, distance: 0.8, lat: 40.7128, lng: -74.006, address: "123 Main St", priceLevel: 2 },
  { name: "Sakura Garden", cuisine: "Japanese", rating: 4.7, distance: 1.2, lat: 40.7135, lng: -74.008, address: "456 Oak Ave", priceLevel: 3 },
  { name: "Taco Fiesta", cuisine: "Mexican", rating: 4.3, distance: 0.5, lat: 40.7122, lng: -74.004, address: "789 Elm Blvd", priceLevel: 1 },
  { name: "Green Leaf Cafe", cuisine: "Vegetarian", rating: 4.6, distance: 1.0, lat: 40.7140, lng: -74.010, address: "321 Pine St", priceLevel: 2 },
  { name: "Burger Palace", cuisine: "American", rating: 4.2, distance: 0.7, lat: 40.7125, lng: -74.005, address: "654 Maple Dr", priceLevel: 1 },
  { name: "Spice Route", cuisine: "Indian", rating: 4.8, distance: 1.5, lat: 40.7145, lng: -74.012, address: "987 Cedar Ln", priceLevel: 2 },
  { name: "Le Petit Bistro", cuisine: "French", rating: 4.9, distance: 2.0, lat: 40.7150, lng: -74.015, address: "159 Birch Way", priceLevel: 3 },
  { name: "Noodle House", cuisine: "Chinese", rating: 4.4, distance: 0.9, lat: 40.7130, lng: -74.007, address: "753 Willow Ct", priceLevel: 1 },
  { name: "Mediterranean Delight", cuisine: "Mediterranean", rating: 4.5, distance: 1.3, lat: 40.7138, lng: -74.009, address: "852 Spruce Ave", priceLevel: 2 },
  { name: "Thai Orchid", cuisine: "Thai", rating: 4.6, distance: 1.1, lat: 40.7132, lng: -74.006, address: "951 Ash Rd", priceLevel: 2 },
  { name: "Seoul Kitchen", cuisine: "Korean", rating: 4.5, distance: 1.4, lat: 40.7142, lng: -74.011, address: "147 Bamboo St", priceLevel: 2 },
  { name: "Athens Taverna", cuisine: "Greek", rating: 4.4, distance: 0.6, lat: 40.7126, lng: -74.003, address: "258 Olive Way", priceLevel: 2 },
];

// ============== ROUTES ==============

// Health check
app.get('/api', (req, res) => {
  res.json({ status: 'ok', message: 'LunchSync API is running' });
});

app.get('/api/health', async (req, res) => {
  try {
    await connectToDatabase();
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// ============== AUTH ROUTES ==============

app.post('/api/auth/register', async (req, res) => {
  try {
    await connectToDatabase();
    const { name, email, password, company, foodPreference, radius } = req.body;
    
    if (!name || !email || !password || !company) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }
    
    const hashedPassword = await bcrypt.hash(password, 12);
    
    const user = new User({
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      company,
      foodPreference: foodPreference || 'No Preference',
      radius: radius || 1.5
    });
    
    await user.save();
    
    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '7d' });
    
    const userResponse = user.toObject();
    delete userResponse.password;
    
    res.status(201).json({ user: userResponse, token });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed: ' + error.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    await connectToDatabase();
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }
    
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '7d' });
    
    const userResponse = user.toObject();
    delete userResponse.password;
    
    res.json({ user: userResponse, token });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed: ' + error.message });
  }
});

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const user = await User.findById(req.user._id).select('-password');
    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get user' });
  }
});

// ============== USER ROUTES ==============

app.put('/api/users/profile', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const { name, company, foodPreference, radius } = req.body;
    
    const updates = { updatedAt: new Date() };
    if (name) updates.name = name;
    if (company) updates.company = company;
    if (foodPreference) updates.foodPreference = foodPreference;
    if (radius !== undefined) updates.radius = Math.min(Math.max(radius, 0.5), 5);
    
    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true }).select('-password');
    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

app.put('/api/users/photo', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const { photo } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { photo, updatedAt: new Date() },
      { new: true }
    ).select('-password');
    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update photo' });
  }
});

app.get('/api/users/search', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const { email } = req.query;
    if (!email) return res.json({ users: [] });
    
    const users = await User.find({
      email: { $regex: email, $options: 'i' },
      _id: { $ne: req.user._id }
    }).select('-password').limit(10);
    
    res.json({ users });
  } catch (error) {
    res.status(500).json({ error: 'Failed to search users' });
  }
});

app.post('/api/users/visit', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const { restaurant, cuisine, address, rating } = req.body;
    
    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        $push: { visitHistory: { restaurant, cuisine, address, rating, date: new Date() } },
        updatedAt: new Date()
      },
      { new: true }
    ).select('-password');
    
    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: 'Failed to add visit' });
  }
});

// ============== GROUP ROUTES ==============

app.get('/api/groups', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const groups = await Group.find().populate('createdBy', 'name email');
    res.json({ groups });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get groups' });
  }
});

app.post('/api/groups', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const { name } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Group name is required' });
    }
    
    const currentUser = await User.findById(req.user._id);
    if (currentUser.groupId) {
      return res.status(400).json({ error: 'You are already in a group. Leave your current group first.' });
    }
    
    const group = new Group({ name, createdBy: req.user._id });
    await group.save();
    
    await User.findByIdAndUpdate(req.user._id, { groupId: group._id, addedBy: null, updatedAt: new Date() });
    
    res.status(201).json({ group });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create group' });
  }
});

app.get('/api/groups/:groupId', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const { groupId } = req.params;
    
    const group = await Group.findById(groupId).populate('createdBy', 'name email');
    if (!group) return res.status(404).json({ error: 'Group not found' });
    
    const members = await User.find({ groupId }).select('-password');
    res.json({ group, members });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get group' });
  }
});

app.post('/api/groups/:groupId/join', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const { groupId } = req.params;
    
    const currentUser = await User.findById(req.user._id);
    if (currentUser.groupId) {
      return res.status(400).json({ error: 'You are already in a group' });
    }
    
    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ error: 'Group not found' });
    
    await User.findByIdAndUpdate(req.user._id, { groupId: group._id, addedBy: null, updatedAt: new Date() });
    res.json({ message: 'Joined group successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to join group' });
  }
});

app.post('/api/groups/:groupId/add-member', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const { groupId } = req.params;
    const { userId } = req.body;
    
    const currentUser = await User.findById(req.user._id);
    if (currentUser.groupId?.toString() !== groupId) {
      return res.status(403).json({ error: 'You are not a member of this group' });
    }
    
    const userToAdd = await User.findById(userId);
    if (!userToAdd) return res.status(404).json({ error: 'User not found' });
    if (userToAdd.groupId) return res.status(400).json({ error: 'User is already in a group' });
    
    await User.findByIdAndUpdate(userId, { groupId, addedBy: req.user._id, updatedAt: new Date() });
    res.json({ message: 'User added to group successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to add member' });
  }
});

app.post('/api/groups/:groupId/remove-member', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const { groupId } = req.params;
    const { userId } = req.body;
    
    const userToRemove = await User.findById(userId);
    if (!userToRemove) return res.status(404).json({ error: 'User not found' });
    
    const isSelf = userId === req.user._id.toString();
    const isAdder = userToRemove.addedBy?.toString() === req.user._id.toString();
    const group = await Group.findById(groupId);
    const isGroupCreator = group?.createdBy.toString() === req.user._id.toString();
    
    if (!isSelf && !isAdder && !isGroupCreator) {
      return res.status(403).json({ error: 'Only the person who added this user can remove them' });
    }
    
    await User.findByIdAndUpdate(userId, { groupId: null, addedBy: null, updatedAt: new Date() });
    res.json({ message: 'User removed from group successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to remove member' });
  }
});

app.post('/api/groups/leave', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const currentUser = await User.findById(req.user._id);
    if (!currentUser.groupId) {
      return res.status(400).json({ error: 'You are not in any group' });
    }
    
    await User.findByIdAndUpdate(req.user._id, { groupId: null, addedBy: null, updatedAt: new Date() });
    res.json({ message: 'Left group successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to leave group' });
  }
});

// ============== RESTAURANT ROUTES ==============

app.post('/api/restaurants/find', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const currentUser = await User.findById(req.user._id);
    
    if (!currentUser.groupId) {
      return res.status(400).json({ error: 'You must be in a group to find restaurants' });
    }
    
    const group = await Group.findById(currentUser.groupId);
    if (!group) return res.status(404).json({ error: 'Group not found' });
    
    const currentWeek = getWeekNumber(new Date());
    const currentYear = new Date().getFullYear();
    
    if (group.weeklyResult && 
        group.weeklyResult.week === currentWeek && 
        group.weeklyResult.year === currentYear &&
        !req.body.forceRefresh) {
      return res.json({ restaurant: group.weeklyResult.restaurant, cached: true });
    }
    
    const members = await User.find({ groupId: currentUser.groupId });
    if (members.length === 0) {
      return res.status(400).json({ error: 'No members in group' });
    }
    
    const avgRadius = members.reduce((sum, m) => sum + m.radius, 0) / members.length;
    const preferences = members.map(m => m.foodPreference).filter(p => p !== 'No Preference');
    
    const validRestaurants = mockRestaurants.filter(r => r.distance <= avgRadius);
    if (validRestaurants.length === 0) {
      return res.status(404).json({ error: 'No restaurants found within the average radius' });
    }
    
    const scoredRestaurants = validRestaurants.map(r => {
      let score = r.rating * 10;
      const matchingPrefs = preferences.filter(p => 
        r.cuisine.toLowerCase().includes(p.toLowerCase()) ||
        p.toLowerCase().includes(r.cuisine.toLowerCase())
      );
      score += matchingPrefs.length * 20;
      score -= r.distance * 5;
      return { ...r, score };
    });
    
    scoredRestaurants.sort((a, b) => b.score - a.score);
    
    const weekSeed = currentWeek + group._id.toString().charCodeAt(0);
    const index = weekSeed % Math.min(3, scoredRestaurants.length);
    
    const selectedRestaurant = { ...scoredRestaurants[index] };
    delete selectedRestaurant.score;
    
    group.weeklyResult = { week: currentWeek, year: currentYear, restaurant: selectedRestaurant };
    group.updatedAt = new Date();
    await group.save();
    
    res.json({ restaurant: selectedRestaurant, avgRadius, cached: false });
  } catch (error) {
    console.error('Find restaurant error:', error);
    res.status(500).json({ error: 'Failed to find restaurant: ' + error.message });
  }
});

app.get('/api/restaurants/current', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const currentUser = await User.findById(req.user._id);
    
    if (!currentUser.groupId) {
      return res.status(400).json({ error: 'You must be in a group' });
    }
    
    const group = await Group.findById(currentUser.groupId);
    if (!group) return res.status(404).json({ error: 'Group not found' });
    
    const currentWeek = getWeekNumber(new Date());
    const currentYear = new Date().getFullYear();
    
    if (group.weeklyResult && 
        group.weeklyResult.week === currentWeek && 
        group.weeklyResult.year === currentYear) {
      return res.json({ restaurant: group.weeklyResult.restaurant });
    }
    
    res.json({ restaurant: null });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get restaurant' });
  }
});

// ============== STATS ROUTES ==============

app.get('/api/stats/group', authMiddleware, async (req, res) => {
  try {
    await connectToDatabase();
    const currentUser = await User.findById(req.user._id);
    
    if (!currentUser.groupId) {
      return res.json({ stats: null });
    }
    
    const members = await User.find({ groupId: currentUser.groupId });
    const avgRadius = members.reduce((sum, m) => sum + m.radius, 0) / members.length;
    
    const preferences = {};
    members.forEach(m => {
      if (m.foodPreference !== 'No Preference') {
        preferences[m.foodPreference] = (preferences[m.foodPreference] || 0) + 1;
      }
    });
    
    res.json({ stats: { memberCount: members.length, avgRadius: avgRadius.toFixed(1), preferences } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

// ============== SEED ROUTE ==============

app.post('/api/seed', async (req, res) => {
  try {
    await connectToDatabase();
    
    await User.deleteMany({});
    await Group.deleteMany({});
    
    const password = await bcrypt.hash('demo123', 12);
    
    const demoUsers = [
      { name: 'John Smith', email: 'john@example.com', password, company: 'TechCorp', foodPreference: 'Italian', radius: 1.5 },
      { name: 'Sarah Johnson', email: 'sarah@example.com', password, company: 'DesignHub', foodPreference: 'Japanese', radius: 2.0 },
      { name: 'Mike Chen', email: 'mike@example.com', password, company: 'DataFlow', foodPreference: 'Chinese', radius: 1.0 },
    ];
    
    await User.insertMany(demoUsers);
    res.json({ message: 'Database seeded successfully', demoPassword: 'demo123' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to seed database: ' + error.message });
  }
});

// Handle 404
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

// Export for Vercel
module.exports = app;

// Local development
if (process.env.NODE_ENV !== 'production') {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`🚀 LunchSync server running on port ${PORT}`);
  });
}
