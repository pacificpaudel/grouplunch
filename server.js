const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// MongoDB Atlas Connection
const MONGODB_URI = 'mongodb+srv://finconsultingtech_db_user:moKD5cPTkRaOSOCZ@cluster0.n0dtsml.mongodb.net/grouplunch?retryWrites=true&w=majority&appName=Cluster0';
const JWT_SECRET = 'lunchsync_jwt_secret_key_2024';

mongoose.connect(MONGODB_URI)
  .then(() => console.log('✅ Connected to MongoDB Atlas - grouplunch database'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// ============== SCHEMAS ==============

// User Schema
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

// Group Schema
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

// Restaurant Cache Schema (for storing found restaurants)
const restaurantSchema = new mongoose.Schema({
  name: { type: String, required: true },
  cuisine: { type: String, required: true },
  rating: { type: Number, default: 4.0 },
  distance: { type: Number, required: true },
  address: { type: String, required: true },
  lat: { type: Number, required: true },
  lng: { type: Number, required: true },
  priceLevel: { type: Number, default: 2 },
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
const Group = mongoose.model('Group', groupSchema);
const Restaurant = mongoose.model('Restaurant', restaurantSchema);

// ============== MIDDLEWARE ==============

// Auth Middleware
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

// Multer config for photo uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, `${req.user._id}-${Date.now()}${path.extname(file.originalname)}`);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) {
      return cb(null, true);
    }
    cb(new Error('Only image files are allowed'));
  }
});

// ============== HELPER FUNCTIONS ==============

const getWeekNumber = (date) => {
  const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
  const pastDaysOfYear = (date - firstDayOfYear) / 86400000;
  return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
};

// Mock restaurant data (in production, use Google Places API)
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
  { name: "Casa España", cuisine: "Spanish", rating: 4.6, distance: 1.8, lat: 40.7148, lng: -74.014, address: "369 Fiesta Ave", priceLevel: 3 },
  { name: "Vegan Vibes", cuisine: "Vegan", rating: 4.3, distance: 0.9, lat: 40.7129, lng: -74.006, address: "741 Green St", priceLevel: 2 },
];

// ============== AUTH ROUTES ==============

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, company, foodPreference, radius } = req.body;
    
    // Check if user exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);
    
    // Create user
    const user = new User({
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      company,
      foodPreference: foodPreference || 'No Preference',
      radius: radius || 1.5
    });
    
    await user.save();
    
    // Generate token
    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '7d' });
    
    // Return user without password
    const userResponse = user.toObject();
    delete userResponse.password;
    
    res.status(201).json({ user: userResponse, token });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Find user
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    // Check password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    // Generate token
    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '7d' });
    
    // Return user without password
    const userResponse = user.toObject();
    delete userResponse.password;
    
    res.json({ user: userResponse, token });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Get current user
app.get('/api/auth/me', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get user' });
  }
});

// ============== USER ROUTES ==============

// Update profile
app.put('/api/users/profile', authMiddleware, async (req, res) => {
  try {
    const { name, company, foodPreference, radius } = req.body;
    
    const updates = {};
    if (name) updates.name = name;
    if (company) updates.company = company;
    if (foodPreference) updates.foodPreference = foodPreference;
    if (radius !== undefined) updates.radius = Math.min(Math.max(radius, 0.5), 5);
    updates.updatedAt = new Date();
    
    const user = await User.findByIdAndUpdate(
      req.user._id,
      updates,
      { new: true }
    ).select('-password');
    
    res.json({ user });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Update profile photo (base64)
app.put('/api/users/photo', authMiddleware, async (req, res) => {
  try {
    const { photo } = req.body;
    
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { photo, updatedAt: new Date() },
      { new: true }
    ).select('-password');
    
    res.json({ user });
  } catch (error) {
    console.error('Update photo error:', error);
    res.status(500).json({ error: 'Failed to update photo' });
  }
});

// Search users by email
app.get('/api/users/search', authMiddleware, async (req, res) => {
  try {
    const { email } = req.query;
    
    if (!email) {
      return res.json({ users: [] });
    }
    
    const users = await User.find({
      email: { $regex: email, $options: 'i' },
      _id: { $ne: req.user._id }
    }).select('-password').limit(10);
    
    res.json({ users });
  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({ error: 'Failed to search users' });
  }
});

// Add visit to history
app.post('/api/users/visit', authMiddleware, async (req, res) => {
  try {
    const { restaurant, cuisine, address, rating } = req.body;
    
    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        $push: {
          visitHistory: {
            restaurant,
            cuisine,
            address,
            rating,
            date: new Date()
          }
        },
        updatedAt: new Date()
      },
      { new: true }
    ).select('-password');
    
    res.json({ user });
  } catch (error) {
    console.error('Add visit error:', error);
    res.status(500).json({ error: 'Failed to add visit' });
  }
});

// ============== GROUP ROUTES ==============

// Get all groups
app.get('/api/groups', authMiddleware, async (req, res) => {
  try {
    const groups = await Group.find().populate('createdBy', 'name email');
    res.json({ groups });
  } catch (error) {
    console.error('Get groups error:', error);
    res.status(500).json({ error: 'Failed to get groups' });
  }
});

// Create group
app.post('/api/groups', authMiddleware, async (req, res) => {
  try {
    const { name } = req.body;
    
    // Check if user is already in a group
    if (req.user.groupId) {
      return res.status(400).json({ error: 'You are already in a group. Leave your current group first.' });
    }
    
    // Create group
    const group = new Group({
      name,
      createdBy: req.user._id
    });
    
    await group.save();
    
    // Add user to group
    await User.findByIdAndUpdate(req.user._id, {
      groupId: group._id,
      addedBy: null,
      updatedAt: new Date()
    });
    
    res.status(201).json({ group });
  } catch (error) {
    console.error('Create group error:', error);
    res.status(500).json({ error: 'Failed to create group' });
  }
});

// Get group details with members
app.get('/api/groups/:groupId', authMiddleware, async (req, res) => {
  try {
    const { groupId } = req.params;
    
    const group = await Group.findById(groupId).populate('createdBy', 'name email');
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }
    
    const members = await User.find({ groupId }).select('-password');
    
    res.json({ group, members });
  } catch (error) {
    console.error('Get group error:', error);
    res.status(500).json({ error: 'Failed to get group' });
  }
});

// Join group
app.post('/api/groups/:groupId/join', authMiddleware, async (req, res) => {
  try {
    const { groupId } = req.params;
    
    // Check if user is already in a group
    if (req.user.groupId) {
      return res.status(400).json({ error: 'You are already in a group. Leave your current group first.' });
    }
    
    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }
    
    await User.findByIdAndUpdate(req.user._id, {
      groupId: group._id,
      addedBy: null,
      updatedAt: new Date()
    });
    
    res.json({ message: 'Joined group successfully' });
  } catch (error) {
    console.error('Join group error:', error);
    res.status(500).json({ error: 'Failed to join group' });
  }
});

// Add user to group
app.post('/api/groups/:groupId/add-member', authMiddleware, async (req, res) => {
  try {
    const { groupId } = req.params;
    const { userId } = req.body;
    
    // Verify the requester is in this group
    if (req.user.groupId?.toString() !== groupId) {
      return res.status(403).json({ error: 'You are not a member of this group' });
    }
    
    const userToAdd = await User.findById(userId);
    if (!userToAdd) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    if (userToAdd.groupId) {
      return res.status(400).json({ error: 'User is already in a group' });
    }
    
    await User.findByIdAndUpdate(userId, {
      groupId,
      addedBy: req.user._id,
      updatedAt: new Date()
    });
    
    res.json({ message: 'User added to group successfully' });
  } catch (error) {
    console.error('Add member error:', error);
    res.status(500).json({ error: 'Failed to add member' });
  }
});

// Remove user from group
app.post('/api/groups/:groupId/remove-member', authMiddleware, async (req, res) => {
  try {
    const { groupId } = req.params;
    const { userId } = req.body;
    
    const userToRemove = await User.findById(userId);
    if (!userToRemove) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Check permission: only the person who added them or themselves can remove
    const isSelf = userId === req.user._id.toString();
    const isAdder = userToRemove.addedBy?.toString() === req.user._id.toString();
    const isGroupCreator = (await Group.findById(groupId))?.createdBy.toString() === req.user._id.toString();
    
    if (!isSelf && !isAdder && !isGroupCreator) {
      return res.status(403).json({ error: 'Only the person who added this user can remove them' });
    }
    
    await User.findByIdAndUpdate(userId, {
      groupId: null,
      addedBy: null,
      updatedAt: new Date()
    });
    
    res.json({ message: 'User removed from group successfully' });
  } catch (error) {
    console.error('Remove member error:', error);
    res.status(500).json({ error: 'Failed to remove member' });
  }
});

// Leave group
app.post('/api/groups/leave', authMiddleware, async (req, res) => {
  try {
    if (!req.user.groupId) {
      return res.status(400).json({ error: 'You are not in any group' });
    }
    
    await User.findByIdAndUpdate(req.user._id, {
      groupId: null,
      addedBy: null,
      updatedAt: new Date()
    });
    
    res.json({ message: 'Left group successfully' });
  } catch (error) {
    console.error('Leave group error:', error);
    res.status(500).json({ error: 'Failed to leave group' });
  }
});

// ============== RESTAURANT ROUTES ==============

// Find restaurant for group
app.post('/api/restaurants/find', authMiddleware, async (req, res) => {
  try {
    if (!req.user.groupId) {
      return res.status(400).json({ error: 'You must be in a group to find restaurants' });
    }
    
    const group = await Group.findById(req.user.groupId);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }
    
    const currentWeek = getWeekNumber(new Date());
    const currentYear = new Date().getFullYear();
    
    // Check if we already have a result for this week
    if (group.weeklyResult && 
        group.weeklyResult.week === currentWeek && 
        group.weeklyResult.year === currentYear &&
        !req.body.forceRefresh) {
      return res.json({ restaurant: group.weeklyResult.restaurant, cached: true });
    }
    
    // Get all group members
    const members = await User.find({ groupId: req.user.groupId });
    
    if (members.length === 0) {
      return res.status(400).json({ error: 'No members in group' });
    }
    
    // Calculate average radius
    const avgRadius = members.reduce((sum, m) => sum + m.radius, 0) / members.length;
    
    // Get all preferences (excluding 'No Preference')
    const preferences = members
      .map(m => m.foodPreference)
      .filter(p => p !== 'No Preference');
    
    // Filter restaurants by radius
    const validRestaurants = mockRestaurants.filter(r => r.distance <= avgRadius);
    
    if (validRestaurants.length === 0) {
      return res.status(404).json({ error: 'No restaurants found within the average radius' });
    }
    
    // Score restaurants based on preferences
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
    
    // Sort by score
    scoredRestaurants.sort((a, b) => b.score - a.score);
    
    // Use week-based seed for consistency within the week
    const weekSeed = currentWeek + group._id.toString().charCodeAt(0);
    const index = weekSeed % Math.min(3, scoredRestaurants.length);
    
    const selectedRestaurant = scoredRestaurants[index];
    delete selectedRestaurant.score;
    
    // Save weekly result
    group.weeklyResult = {
      week: currentWeek,
      year: currentYear,
      restaurant: selectedRestaurant
    };
    group.updatedAt = new Date();
    await group.save();
    
    res.json({ restaurant: selectedRestaurant, avgRadius, cached: false });
  } catch (error) {
    console.error('Find restaurant error:', error);
    res.status(500).json({ error: 'Failed to find restaurant' });
  }
});

// Get group's current restaurant
app.get('/api/restaurants/current', authMiddleware, async (req, res) => {
  try {
    if (!req.user.groupId) {
      return res.status(400).json({ error: 'You must be in a group' });
    }
    
    const group = await Group.findById(req.user.groupId);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }
    
    const currentWeek = getWeekNumber(new Date());
    const currentYear = new Date().getFullYear();
    
    if (group.weeklyResult && 
        group.weeklyResult.week === currentWeek && 
        group.weeklyResult.year === currentYear) {
      return res.json({ restaurant: group.weeklyResult.restaurant });
    }
    
    res.json({ restaurant: null });
  } catch (error) {
    console.error('Get current restaurant error:', error);
    res.status(500).json({ error: 'Failed to get restaurant' });
  }
});

// ============== STATS ROUTES ==============

// Get group stats
app.get('/api/stats/group', authMiddleware, async (req, res) => {
  try {
    if (!req.user.groupId) {
      return res.json({ stats: null });
    }
    
    const members = await User.find({ groupId: req.user.groupId });
    
    const avgRadius = members.reduce((sum, m) => sum + m.radius, 0) / members.length;
    
    const preferences = {};
    members.forEach(m => {
      if (m.foodPreference !== 'No Preference') {
        preferences[m.foodPreference] = (preferences[m.foodPreference] || 0) + 1;
      }
    });
    
    res.json({
      stats: {
        memberCount: members.length,
        avgRadius: avgRadius.toFixed(1),
        preferences
      }
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

// ============== SEED DATA (Development) ==============

app.post('/api/seed', async (req, res) => {
  try {
    // Clear existing data
    await User.deleteMany({});
    await Group.deleteMany({});
    
    // Create demo users
    const password = await bcrypt.hash('demo123', 12);
    
    const demoUsers = [
      { name: 'John Smith', email: 'john@example.com', password, company: 'TechCorp', foodPreference: 'Italian', radius: 1.5 },
      { name: 'Sarah Johnson', email: 'sarah@example.com', password, company: 'DesignHub', foodPreference: 'Japanese', radius: 2.0 },
      { name: 'Mike Chen', email: 'mike@example.com', password, company: 'DataFlow', foodPreference: 'Chinese', radius: 1.0 },
    ];
    
    await User.insertMany(demoUsers);
    
    res.json({ message: 'Database seeded successfully', demoPassword: 'demo123' });
  } catch (error) {
    console.error('Seed error:', error);
    res.status(500).json({ error: 'Failed to seed database' });
  }
});

// Create uploads directory
const fs = require('fs');
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 LunchSync server running on port ${PORT}`);
  console.log(`📍 API available at http://localhost:${PORT}/api`);
});
