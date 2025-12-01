# 🍽️ LunchSync - Team Lunch Planning SaaS

A full-stack application that helps teams discover the perfect lunch spot together based on everyone's preferences and location radius.

## Features

### ✅ User Management
- User registration with name, email, company, food preference, and search radius
- Secure authentication with JWT tokens
- Profile photo upload (base64)
- Adjustable food preferences and search radius

### ✅ Group Management
- Create and join groups
- One user can only be in one group at a time
- Add registered users to your group via email search
- Only the person who added a user can remove them (or themselves)
- Group switching capability

### ✅ Restaurant Finding
- Intelligent restaurant selection based on group preferences
- Average radius calculation across all group members
- Weekly consistency - same result for all group members for the week
- Re-evaluation on each "Find Restaurant" click
- Google Maps integration with directions

### ✅ Visit History
- Automatic tracking of restaurant visits
- View history in profile page

---

## Tech Stack

- **Frontend**: React 18
- **Backend**: Node.js + Express
- **Database**: MongoDB Atlas
- **Authentication**: JWT + bcrypt
- **Styling**: Inline CSS (no dependencies)

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ installed
- npm or yarn
- MongoDB Atlas account (already configured)

### 1. Clone/Download the Project

```bash
# Navigate to the project folder
cd lunchsync-fullstack
```

### 2. Backend Setup

```bash
# Navigate to backend folder
cd backend

# Install dependencies
npm install

# Start the server
npm start

# Or for development with auto-reload
npm run dev
```

The backend will start on `http://localhost:5000`

### 3. Frontend Setup

```bash
# Open a new terminal and navigate to frontend folder
cd frontend

# Install dependencies
npm install

# Start the React app
npm start
```

The frontend will start on `http://localhost:3000`

---

## 📡 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login user |
| GET | `/api/auth/me` | Get current user |

### Users
| Method | Endpoint | Description |
|--------|----------|-------------|
| PUT | `/api/users/profile` | Update profile |
| PUT | `/api/users/photo` | Update profile photo |
| GET | `/api/users/search?email=` | Search users by email |
| POST | `/api/users/visit` | Add restaurant visit |

### Groups
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/groups` | Get all groups |
| POST | `/api/groups` | Create new group |
| GET | `/api/groups/:id` | Get group with members |
| POST | `/api/groups/:id/join` | Join a group |
| POST | `/api/groups/:id/add-member` | Add member to group |
| POST | `/api/groups/:id/remove-member` | Remove member from group |
| POST | `/api/groups/leave` | Leave current group |

### Restaurants
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/restaurants/find` | Find restaurant for group |
| GET | `/api/restaurants/current` | Get current week's restaurant |

### Utilities
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/stats/group` | Get group statistics |
| POST | `/api/seed` | Seed demo data |

---

## 🗄️ Database Collections

### Users Collection
```javascript
{
  _id: ObjectId,
  name: String,
  email: String (unique),
  password: String (hashed),
  company: String,
  foodPreference: String,
  radius: Number (0.5-5),
  photo: String (base64),
  groupId: ObjectId (ref: Group),
  addedBy: ObjectId (ref: User),
  visitHistory: [{
    restaurant: String,
    cuisine: String,
    date: Date,
    address: String,
    rating: Number
  }],
  createdAt: Date,
  updatedAt: Date
}
```

### Groups Collection
```javascript
{
  _id: ObjectId,
  name: String,
  createdBy: ObjectId (ref: User),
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
  createdAt: Date,
  updatedAt: Date
}
```

---

## 🔧 Configuration

### MongoDB Atlas
The connection string is already configured in `server.js`:
```
mongodb+srv://finconsultingtech_db_user:***@cluster0.n0dtsml.mongodb.net/grouplunch
```

### Google Maps API (Optional)
To enable map embeds and directions:
1. Get a Google Maps API key from [Google Cloud Console](https://console.cloud.google.com)
2. Enable Maps JavaScript API and Embed API
3. Replace `YOUR_GOOGLE_MAPS_API_KEY` in `frontend/src/App.jsx`

---

## 📱 Usage

### 1. Register
- Fill out the registration form with your details
- Select your food preference and search radius

### 2. Create/Join Group
- Create a new group with a name
- Or join an existing group

### 3. Add Team Members
- Search for registered users by email
- Add them to your group

### 4. Find Restaurant
- Click "Find Today's Restaurant"
- All group members see the same result
- Result stays consistent for the week
- Click "Get Directions" to navigate

### 5. Track History
- View your restaurant visit history in Profile
- Adjust preferences anytime

---

## 🔒 Security Notes

For production deployment:
1. Change `JWT_SECRET` to a strong, random value
2. Use environment variables for sensitive data
3. Enable HTTPS
4. Add rate limiting
5. Implement refresh tokens
6. Add input validation/sanitization

---

## 📝 Demo Accounts

After running `POST /api/seed`:
- **Email**: john@example.com, sarah@example.com, mike@example.com
- **Password**: demo123

---

## 🐛 Troubleshooting

### MongoDB Connection Issues
- Ensure your IP is whitelisted in Atlas
- Check connection string format
- Verify credentials

### CORS Errors
- Backend runs on port 5000
- Frontend runs on port 3000
- CORS is configured to allow all origins (development only)

### Port Already in Use
```bash
# Kill process on port 5000
npx kill-port 5000

# Or change PORT in server.js
```

---

## 📄 License

MIT License - Feel free to use for personal or commercial projects.

---

## 🤝 Support

For issues or questions, create an issue in the repository or contact the development team.

Happy lunching! 🍽️
