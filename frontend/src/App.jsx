import React, { useState, useEffect, useCallback, createContext, useContext } from 'react';

// ============== CONFIGURATION ==============
// Change this to your deployed backend URL
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const GOOGLE_MAPS_API_KEY = process.env.REACT_APP_GOOGLE_MAPS_KEY || 'YOUR_GOOGLE_MAPS_API_KEY';

// ============== API SERVICE ==============
const api = {
  getToken: () => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('lunchsync_token');
    }
    return null;
  },
  setToken: (token) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('lunchsync_token', token);
    }
  },
  removeToken: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('lunchsync_token');
    }
  },
  
  async request(endpoint, options = {}) {
    const token = this.getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    };
    
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Request failed');
      }
      
      return data;
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  },
  
  // Auth
  register: (userData) => api.request('/auth/register', { method: 'POST', body: JSON.stringify(userData) }),
  login: (credentials) => api.request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
  getMe: () => api.request('/auth/me'),
  
  // Users
  updateProfile: (updates) => api.request('/users/profile', { method: 'PUT', body: JSON.stringify(updates) }),
  updatePhoto: (photo) => api.request('/users/photo', { method: 'PUT', body: JSON.stringify({ photo }) }),
  searchUsers: (email) => api.request(`/users/search?email=${encodeURIComponent(email)}`),
  addVisit: (visit) => api.request('/users/visit', { method: 'POST', body: JSON.stringify(visit) }),
  
  // Groups
  getGroups: () => api.request('/groups'),
  createGroup: (name) => api.request('/groups', { method: 'POST', body: JSON.stringify({ name }) }),
  getGroup: (groupId) => api.request(`/groups/${groupId}`),
  joinGroup: (groupId) => api.request(`/groups/${groupId}/join`, { method: 'POST' }),
  addMember: (groupId, userId) => api.request(`/groups/${groupId}/add-member`, { method: 'POST', body: JSON.stringify({ userId }) }),
  removeMember: (groupId, userId) => api.request(`/groups/${groupId}/remove-member`, { method: 'POST', body: JSON.stringify({ userId }) }),
  leaveGroup: () => api.request('/groups/leave', { method: 'POST' }),
  
  // Restaurants
  findRestaurant: (forceRefresh = false) => api.request('/restaurants/find', { method: 'POST', body: JSON.stringify({ forceRefresh }) }),
  getCurrentRestaurant: () => api.request('/restaurants/current'),
  
  // Stats
  getGroupStats: () => api.request('/stats/group'),
  
  // Health
  health: () => api.request('/health'),
};

// ============== AUTH CONTEXT ==============
const AuthContext = createContext(null);

const useAuth = () => useContext(AuthContext);

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const initAuth = async () => {
      const token = api.getToken();
      if (token) {
        try {
          const { user } = await api.getMe();
          setUser(user);
        } catch (error) {
          console.error('Auth init error:', error);
          api.removeToken();
        }
      }
      setLoading(false);
    };
    initAuth();
  }, []);
  
  const login = async (credentials) => {
    const { user, token } = await api.login(credentials);
    api.setToken(token);
    setUser(user);
    return user;
  };
  
  const register = async (userData) => {
    const { user, token } = await api.register(userData);
    api.setToken(token);
    setUser(user);
    return user;
  };
  
  const logout = () => {
    api.removeToken();
    setUser(null);
  };
  
  const refreshUser = async () => {
    try {
      const { user } = await api.getMe();
      setUser(user);
      return user;
    } catch (error) {
      console.error('Refresh user error:', error);
      throw error;
    }
  };
  
  return (
    <AuthContext.Provider value={{ user, setUser, login, register, logout, refreshUser, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

// ============== FOOD PREFERENCES ==============
const foodPreferences = [
  "Italian", "Japanese", "Mexican", "Vegetarian", "Vegan", "American",
  "Indian", "French", "Chinese", "Mediterranean", "Thai", "Korean",
  "Greek", "Spanish", "No Preference"
];

// ============== COMPONENTS ==============

// Loading Spinner
const Spinner = () => (
  <div style={{
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '40px'
  }}>
    <div style={{
      width: '40px',
      height: '40px',
      border: '4px solid #FEF3C7',
      borderTopColor: '#D97706',
      borderRadius: '50%',
      animation: 'spin 1s linear infinite'
    }} />
    <style>{`
      @keyframes spin {
        to { transform: rotate(360deg); }
      }
    `}</style>
  </div>
);

// Toast Notification
const Toast = ({ message, type, onClose }) => (
  <div style={{
    position: 'fixed',
    top: '20px',
    right: '20px',
    padding: '16px 24px',
    borderRadius: '12px',
    background: type === 'error' ? '#FEE2E2' : '#D1FAE5',
    color: type === 'error' ? '#DC2626' : '#059669',
    fontWeight: '600',
    boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
    zIndex: 1000,
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    animation: 'slideIn 0.3s ease'
  }}>
    <span>{type === 'error' ? '❌' : '✅'}</span>
    {message}
    <button
      onClick={onClose}
      style={{
        background: 'none',
        border: 'none',
        cursor: 'pointer',
        fontSize: '18px',
        marginLeft: '8px'
      }}
    >×</button>
    <style>{`
      @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
    `}</style>
  </div>
);

// Auth Page Component
const AuthPage = () => {
  const { login, register } = useAuth();
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [registerForm, setRegisterForm] = useState({
    name: '', email: '', password: '', company: '', foodPreference: 'No Preference', radius: 1.5
  });
  
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login(loginForm);
    } catch (err) {
      setError(err.message || 'Login failed');
    }
    setLoading(false);
  };
  
  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await register(registerForm);
    } catch (err) {
      setError(err.message || 'Registration failed');
    }
    setLoading(false);
  };
  
  const inputStyle = {
    width: '100%',
    padding: '12px 14px',
    border: '2px solid #E5E7EB',
    borderRadius: '8px',
    fontSize: '14px',
    outline: 'none',
    fontFamily: '"Source Sans Pro", sans-serif',
    boxSizing: 'border-box',
    transition: 'border-color 0.2s'
  };
  
  return (
    <div style={{
      minHeight: '100vh',
      backgroundImage: 'url("https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1920")',
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: '"Playfair Display", Georgia, serif',
      position: 'relative'
    }}>
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'linear-gradient(135deg, rgba(30, 30, 40, 0.85) 0%, rgba(60, 40, 30, 0.85) 100%)'
      }} />
      
      <div style={{
        position: 'relative',
        background: 'rgba(255, 255, 255, 0.95)',
        backdropFilter: 'blur(20px)',
        borderRadius: '24px',
        padding: '48px',
        width: '100%',
        maxWidth: '480px',
        margin: '20px',
        boxShadow: '0 25px 80px rgba(0,0,0,0.4)'
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            width: '72px',
            height: '72px',
            background: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px',
            boxShadow: '0 8px 24px rgba(217, 119, 6, 0.4)'
          }}>
            <span style={{ fontSize: '32px' }}>🍽️</span>
          </div>
          <h1 style={{ fontSize: '32px', fontWeight: '700', color: '#1F2937', margin: '0 0 8px' }}>
            LunchSync
          </h1>
          <p style={{ color: '#6B7280', fontSize: '14px', fontFamily: '"Source Sans Pro", sans-serif', margin: 0 }}>
            Where teams discover their perfect lunch spot
          </p>
        </div>
        
        {error && (
          <div style={{
            padding: '12px 16px',
            background: '#FEE2E2',
            borderRadius: '8px',
            color: '#DC2626',
            marginBottom: '16px',
            fontSize: '14px',
            fontFamily: '"Source Sans Pro", sans-serif'
          }}>
            {error}
          </div>
        )}
        
        {/* Toggle */}
        <div style={{
          display: 'flex',
          background: '#F3F4F6',
          borderRadius: '12px',
          padding: '4px',
          marginBottom: '24px'
        }}>
          <button
            onClick={() => setIsLoginMode(true)}
            style={{
              flex: 1,
              padding: '12px',
              border: 'none',
              borderRadius: '8px',
              background: isLoginMode ? 'white' : 'transparent',
              color: isLoginMode ? '#D97706' : '#6B7280',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.2s',
              boxShadow: isLoginMode ? '0 2px 8px rgba(0,0,0,0.1)' : 'none',
              fontFamily: '"Source Sans Pro", sans-serif'
            }}
          >
            Sign In
          </button>
          <button
            onClick={() => setIsLoginMode(false)}
            style={{
              flex: 1,
              padding: '12px',
              border: 'none',
              borderRadius: '8px',
              background: !isLoginMode ? 'white' : 'transparent',
              color: !isLoginMode ? '#D97706' : '#6B7280',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.2s',
              boxShadow: !isLoginMode ? '0 2px 8px rgba(0,0,0,0.1)' : 'none',
              fontFamily: '"Source Sans Pro", sans-serif'
            }}
          >
            Register
          </button>
        </div>
        
        {isLoginMode ? (
          <form onSubmit={handleLogin}>
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', marginBottom: '6px', color: '#374151', fontSize: '14px', fontWeight: '500', fontFamily: '"Source Sans Pro", sans-serif' }}>
                Email
              </label>
              <input
                type="email"
                value={loginForm.email}
                onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                required
                placeholder="you@company.com"
                style={inputStyle}
              />
            </div>
            <div style={{ marginBottom: '24px' }}>
              <label style={{ display: 'block', marginBottom: '6px', color: '#374151', fontSize: '14px', fontWeight: '500', fontFamily: '"Source Sans Pro", sans-serif' }}>
                Password
              </label>
              <input
                type="password"
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                required
                placeholder="••••••••"
                style={inputStyle}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                padding: '16px',
                background: loading ? '#9CA3AF' : 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '12px',
                fontSize: '16px',
                fontWeight: '600',
                cursor: loading ? 'not-allowed' : 'pointer',
                boxShadow: '0 4px 16px rgba(217, 119, 6, 0.4)',
                fontFamily: '"Source Sans Pro", sans-serif'
              }}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister}>
            <div style={{ display: 'grid', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '4px', color: '#374151', fontSize: '13px', fontWeight: '500', fontFamily: '"Source Sans Pro", sans-serif' }}>
                  Full Name
                </label>
                <input
                  type="text"
                  value={registerForm.name}
                  onChange={(e) => setRegisterForm({ ...registerForm, name: e.target.value })}
                  required
                  placeholder="Jane Doe"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '4px', color: '#374151', fontSize: '13px', fontWeight: '500', fontFamily: '"Source Sans Pro", sans-serif' }}>
                  Email
                </label>
                <input
                  type="email"
                  value={registerForm.email}
                  onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                  required
                  placeholder="jane@company.com"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '4px', color: '#374151', fontSize: '13px', fontWeight: '500', fontFamily: '"Source Sans Pro", sans-serif' }}>
                  Password
                </label>
                <input
                  type="password"
                  value={registerForm.password}
                  onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                  required
                  placeholder="••••••••"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '4px', color: '#374151', fontSize: '13px', fontWeight: '500', fontFamily: '"Source Sans Pro", sans-serif' }}>
                  Company
                </label>
                <input
                  type="text"
                  value={registerForm.company}
                  onChange={(e) => setRegisterForm({ ...registerForm, company: e.target.value })}
                  required
                  placeholder="Acme Inc."
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '4px', color: '#374151', fontSize: '13px', fontWeight: '500', fontFamily: '"Source Sans Pro", sans-serif' }}>
                  Food Preference
                </label>
                <select
                  value={registerForm.foodPreference}
                  onChange={(e) => setRegisterForm({ ...registerForm, foodPreference: e.target.value })}
                  style={{ ...inputStyle, background: 'white' }}
                >
                  {foodPreferences.map(pref => (
                    <option key={pref} value={pref}>{pref}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '4px', color: '#374151', fontSize: '13px', fontWeight: '500', fontFamily: '"Source Sans Pro", sans-serif' }}>
                  Search Radius: {registerForm.radius} km
                </label>
                <input
                  type="range"
                  min="0.5"
                  max="5"
                  step="0.1"
                  value={registerForm.radius}
                  onChange={(e) => setRegisterForm({ ...registerForm, radius: parseFloat(e.target.value) })}
                  style={{ width: '100%', accentColor: '#D97706' }}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                padding: '16px',
                marginTop: '20px',
                background: loading ? '#9CA3AF' : 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '12px',
                fontSize: '16px',
                fontWeight: '600',
                cursor: loading ? 'not-allowed' : 'pointer',
                boxShadow: '0 4px 16px rgba(217, 119, 6, 0.4)',
                fontFamily: '"Source Sans Pro", sans-serif'
              }}
            >
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

// Home Page Component
const HomePage = ({ onNavigate }) => {
  const { user, refreshUser } = useAuth();
  const [groups, setGroups] = useState([]);
  const [groupMembers, setGroupMembers] = useState([]);
  const [currentGroup, setCurrentGroup] = useState(null);
  const [selectedRestaurant, setSelectedRestaurant] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [findingRestaurant, setFindingRestaurant] = useState(false);
  const [toast, setToast] = useState(null);
  
  const [groupName, setGroupName] = useState('');
  const [searchEmail, setSearchEmail] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [groupsData, statsData] = await Promise.all([
        api.getGroups(),
        api.getGroupStats()
      ]);
      setGroups(groupsData.groups || []);
      setStats(statsData.stats);
      
      if (user?.groupId) {
        const groupData = await api.getGroup(user.groupId);
        setCurrentGroup(groupData.group);
        setGroupMembers(groupData.members || []);
        
        try {
          const restaurantData = await api.getCurrentRestaurant();
          if (restaurantData.restaurant) {
            setSelectedRestaurant(restaurantData.restaurant);
          }
        } catch (e) {
          // No current restaurant, that's ok
        }
      } else {
        setCurrentGroup(null);
        setGroupMembers([]);
      }
    } catch (error) {
      console.error('Load data error:', error);
    }
    setLoading(false);
  }, [user?.groupId]);
  
  useEffect(() => {
    loadData();
  }, [loadData]);
  
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };
  
  const handleCreateGroup = async () => {
    if (!groupName.trim()) return;
    try {
      await api.createGroup(groupName);
      await refreshUser();
      setGroupName('');
      showToast('Group created successfully!');
      loadData();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };
  
  const handleJoinGroup = async (groupId) => {
    try {
      await api.joinGroup(groupId);
      await refreshUser();
      showToast('Joined group successfully!');
      loadData();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };
  
  const handleSearchUsers = async () => {
    if (!searchEmail.trim()) return;
    try {
      const data = await api.searchUsers(searchEmail);
      setSearchResults(data.users || []);
    } catch (error) {
      showToast(error.message, 'error');
    }
  };
  
  const handleAddMember = async (userId) => {
    try {
      await api.addMember(user.groupId, userId);
      showToast('Member added successfully!');
      setSearchResults([]);
      setSearchEmail('');
      loadData();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };
  
  const handleRemoveMember = async (userId) => {
    try {
      await api.removeMember(user.groupId, userId);
      if (userId === user._id) {
        await refreshUser();
      }
      showToast('Member removed successfully!');
      loadData();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };
  
  const handleFindRestaurant = async () => {
    setFindingRestaurant(true);
    try {
      const data = await api.findRestaurant(true);
      setSelectedRestaurant(data.restaurant);
      
      // Record visit
      await api.addVisit({
        restaurant: data.restaurant.name,
        cuisine: data.restaurant.cuisine,
        address: data.restaurant.address,
        rating: data.restaurant.rating
      });
      await refreshUser();
      
      showToast(data.cached ? 'Showing this week\'s restaurant!' : 'Found your lunch spot!');
    } catch (error) {
      showToast(error.message, 'error');
    }
    setFindingRestaurant(false);
  };
  
  if (loading) {
    return <Spinner />;
  }
  
  const avgRadius = stats?.avgRadius || '1.5';
  
  return (
    <div>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      
      {/* Welcome Section */}
      <div style={{
        background: 'white',
        borderRadius: '20px',
        padding: '32px',
        marginBottom: '24px',
        boxShadow: '0 4px 24px rgba(0,0,0,0.08)'
      }}>
        <h1 style={{
          fontSize: '28px',
          fontWeight: '700',
          color: '#1F2937',
          margin: '0 0 8px',
          fontFamily: '"Playfair Display", Georgia, serif'
        }}>
          Welcome, {user?.name}! 👋
        </h1>
        <p style={{ color: '#6B7280', margin: 0, fontSize: '16px' }}>
          {currentGroup
            ? `You're part of "${currentGroup.name}" with ${groupMembers.length} member${groupMembers.length > 1 ? 's' : ''}`
            : "Create or join a group to start finding lunch spots together!"}
        </p>
      </div>
      
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '24px' }}>
        {/* Group Section */}
        <div style={{
          background: 'white',
          borderRadius: '20px',
          padding: '28px',
          boxShadow: '0 4px 24px rgba(0,0,0,0.08)'
        }}>
          <h2 style={{
            fontSize: '20px',
            fontWeight: '700',
            color: '#1F2937',
            margin: '0 0 20px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontFamily: '"Playfair Display", Georgia, serif'
          }}>
            <span style={{
              width: '36px',
              height: '36px',
              background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>👥</span>
            {currentGroup ? currentGroup.name : 'Your Group'}
          </h2>
          
          {!currentGroup ? (
            <div>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '6px', color: '#374151', fontSize: '14px', fontWeight: '500' }}>
                  Create a New Group
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="Enter group name..."
                    style={{
                      flex: 1,
                      padding: '12px 16px',
                      border: '2px solid #E5E7EB',
                      borderRadius: '10px',
                      fontSize: '14px',
                      outline: 'none'
                    }}
                  />
                  <button
                    onClick={handleCreateGroup}
                    style={{
                      padding: '12px 24px',
                      background: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
                      color: 'white',
                      border: 'none',
                      borderRadius: '10px',
                      fontWeight: '600',
                      cursor: 'pointer'
                    }}
                  >
                    Create
                  </button>
                </div>
              </div>
              
              {groups.length > 0 && (
                <div>
                  <label style={{ display: 'block', marginBottom: '6px', color: '#374151', fontSize: '14px', fontWeight: '500' }}>
                    Or Join Existing Group
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {groups.map(group => (
                      <button
                        key={group._id}
                        onClick={() => handleJoinGroup(group._id)}
                        style={{
                          padding: '8px 16px',
                          background: '#FEF3C7',
                          border: '2px solid #D97706',
                          borderRadius: '8px',
                          color: '#B45309',
                          fontWeight: '500',
                          cursor: 'pointer'
                        }}
                      >
                        {group.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div>
              {/* Group Members */}
              <div style={{ marginBottom: '20px' }}>
                <h3 style={{
                  fontSize: '14px',
                  fontWeight: '600',
                  color: '#6B7280',
                  margin: '0 0 12px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px'
                }}>Members</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {groupMembers.map(member => (
                    <div
                      key={member._id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '12px 16px',
                        background: member._id === user._id ? '#FEF3C7' : '#F9FAFB',
                        borderRadius: '12px',
                        border: member._id === user._id ? '2px solid #D97706' : '1px solid #E5E7EB'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: '50%',
                          background: member.photo
                            ? `url(${member.photo}) center/cover`
                            : 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
                          backgroundSize: 'cover',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'white',
                          fontWeight: '600',
                          fontSize: '16px'
                        }}>
                          {!member.photo && member.name?.charAt(0)}
                        </div>
                        <div>
                          <div style={{ fontWeight: '600', color: '#1F2937' }}>
                            {member.name} {member._id === user._id && '(You)'}
                          </div>
                          <div style={{ fontSize: '13px', color: '#6B7280' }}>
                            {member.foodPreference} • {member.radius}km
                          </div>
                        </div>
                      </div>
                      {(member.addedBy === user._id || member._id === user._id) && (
                        <button
                          onClick={() => handleRemoveMember(member._id)}
                          style={{
                            padding: '6px 12px',
                            background: '#FEE2E2',
                            border: 'none',
                            borderRadius: '6px',
                            color: '#DC2626',
                            fontSize: '12px',
                            fontWeight: '500',
                            cursor: 'pointer'
                          }}
                        >
                          {member._id === user._id ? 'Leave' : 'Remove'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Add Member */}
              <div style={{
                padding: '16px',
                background: '#F9FAFB',
                borderRadius: '12px',
                border: '1px dashed #D1D5DB'
              }}>
                <h3 style={{ fontSize: '14px', fontWeight: '600', color: '#6B7280', margin: '0 0 12px' }}>
                  Add Member
                </h3>
                <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                  <input
                    type="email"
                    value={searchEmail}
                    onChange={(e) => setSearchEmail(e.target.value)}
                    placeholder="Search by email..."
                    style={{
                      flex: 1,
                      padding: '10px 14px',
                      border: '2px solid #E5E7EB',
                      borderRadius: '8px',
                      fontSize: '14px',
                      outline: 'none'
                    }}
                  />
                  <button
                    onClick={handleSearchUsers}
                    style={{
                      padding: '10px 20px',
                      background: '#D97706',
                      color: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: '600',
                      cursor: 'pointer'
                    }}
                  >
                    Search
                  </button>
                </div>
                {searchResults.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {searchResults.map(foundUser => (
                      <div
                        key={foundUser._id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '10px 12px',
                          background: 'white',
                          borderRadius: '8px',
                          border: '1px solid #E5E7EB'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: '500', color: '#1F2937' }}>{foundUser.name}</div>
                          <div style={{ fontSize: '12px', color: '#6B7280' }}>{foundUser.email}</div>
                        </div>
                        <button
                          onClick={() => handleAddMember(foundUser._id)}
                          disabled={foundUser.groupId !== null}
                          style={{
                            padding: '6px 14px',
                            background: foundUser.groupId ? '#E5E7EB' : '#10B981',
                            color: foundUser.groupId ? '#9CA3AF' : 'white',
                            border: 'none',
                            borderRadius: '6px',
                            fontSize: '12px',
                            fontWeight: '600',
                            cursor: foundUser.groupId ? 'not-allowed' : 'pointer'
                          }}
                        >
                          {foundUser.groupId ? 'In Group' : 'Add'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        
        {/* Restaurant Section */}
        <div style={{
          background: 'white',
          borderRadius: '20px',
          padding: '28px',
          boxShadow: '0 4px 24px rgba(0,0,0,0.08)'
        }}>
          <h2 style={{
            fontSize: '20px',
            fontWeight: '700',
            color: '#1F2937',
            margin: '0 0 20px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontFamily: '"Playfair Display", Georgia, serif'
          }}>
            <span style={{
              width: '36px',
              height: '36px',
              background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>📍</span>
            Find Lunch Spot
          </h2>
          
          {currentGroup ? (
            <>
              {/* Average Radius Display */}
              <div style={{
                padding: '16px',
                background: 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)',
                borderRadius: '12px',
                marginBottom: '20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <div>
                  <div style={{ fontSize: '13px', color: '#059669', fontWeight: '500' }}>
                    Average Group Radius
                  </div>
                  <div style={{ fontSize: '28px', fontWeight: '700', color: '#065F46' }}>
                    {avgRadius} km
                  </div>
                </div>
                <div style={{
                  width: '80px',
                  height: '80px',
                  borderRadius: '50%',
                  border: '4px solid #10B981',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'rgba(16, 185, 129, 0.1)'
                }}>
                  <span style={{ fontSize: '32px' }}>🗺️</span>
                </div>
              </div>
              
              {/* Map Placeholder */}
              <div style={{
                height: '200px',
                background: '#F3F4F6',
                borderRadius: '12px',
                marginBottom: '20px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                border: '2px dashed #D1D5DB',
                position: 'relative',
                overflow: 'hidden'
              }}>
                <div style={{
                  position: 'absolute',
                  width: `${parseFloat(avgRadius) * 60}px`,
                  height: `${parseFloat(avgRadius) * 60}px`,
                  borderRadius: '50%',
                  border: '3px solid #10B981',
                  background: 'rgba(16, 185, 129, 0.15)'
                }} />
                <div style={{ position: 'relative', zIndex: 1, textAlign: 'center' }}>
                  <div style={{ fontSize: '40px', marginBottom: '8px' }}>📍</div>
                  <div style={{ color: '#6B7280', fontSize: '14px' }}>
                    Search area: {avgRadius} km radius
                  </div>
                </div>
              </div>
              
              {/* Find Restaurant Button */}
              <button
                onClick={handleFindRestaurant}
                disabled={findingRestaurant}
                style={{
                  width: '100%',
                  padding: '18px',
                  background: findingRestaurant ? '#9CA3AF' : 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '14px',
                  fontSize: '18px',
                  fontWeight: '700',
                  cursor: findingRestaurant ? 'not-allowed' : 'pointer',
                  boxShadow: '0 8px 24px rgba(217, 119, 6, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px'
                }}
              >
                <span style={{ fontSize: '24px' }}>🍽️</span>
                {findingRestaurant ? 'Finding...' : "Find Today's Restaurant"}
              </button>
              
              {/* Selected Restaurant */}
              {selectedRestaurant && (
                <div style={{
                  marginTop: '24px',
                  padding: '24px',
                  background: 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)',
                  borderRadius: '16px',
                  border: '2px solid #D97706'
                }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
                    <div style={{
                      width: '60px',
                      height: '60px',
                      background: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
                      borderRadius: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '28px',
                      flexShrink: 0
                    }}>
                      🍽️
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{
                        fontSize: '10px',
                        fontWeight: '700',
                        color: '#B45309',
                        textTransform: 'uppercase',
                        letterSpacing: '1px',
                        marginBottom: '4px'
                      }}>
                        Today's Pick
                      </div>
                      <h3 style={{
                        fontSize: '22px',
                        fontWeight: '700',
                        color: '#1F2937',
                        margin: '0 0 6px',
                        fontFamily: '"Playfair Display", Georgia, serif'
                      }}>
                        {selectedRestaurant.name}
                      </h3>
                      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        <span style={{
                          padding: '4px 10px',
                          background: 'white',
                          borderRadius: '20px',
                          fontSize: '12px',
                          color: '#D97706',
                          fontWeight: '600'
                        }}>
                          {selectedRestaurant.cuisine}
                        </span>
                        <span style={{
                          padding: '4px 10px',
                          background: 'white',
                          borderRadius: '20px',
                          fontSize: '12px',
                          color: '#059669',
                          fontWeight: '600'
                        }}>
                          ⭐ {selectedRestaurant.rating}
                        </span>
                        <span style={{
                          padding: '4px 10px',
                          background: 'white',
                          borderRadius: '20px',
                          fontSize: '12px',
                          color: '#6B7280',
                          fontWeight: '600'
                        }}>
                          📍 {selectedRestaurant.distance} km
                        </span>
                      </div>
                      <p style={{ margin: '12px 0 0', color: '#6B7280', fontSize: '14px' }}>
                        {selectedRestaurant.address}
                      </p>
                    </div>
                  </div>
                  
                  {/* Map View */}
                  <div style={{
                    marginTop: '16px',
                    height: '180px',
                    borderRadius: '12px',
                    overflow: 'hidden',
                    border: '2px solid #D97706',
                    background: '#E5E7EB',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <iframe
                      width="100%"
                      height="100%"
                      style={{ border: 0 }}
                      loading="lazy"
                      src={`https://www.google.com/maps/embed/v1/place?key=${GOOGLE_MAPS_API_KEY}&q=${encodeURIComponent(selectedRestaurant.name + ' ' + selectedRestaurant.address)}&zoom=15`}
                      title="Restaurant Location"
                    />
                  </div>
                  
                  {/* Directions Button */}
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(selectedRestaurant.name + ' ' + selectedRestaurant.address)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      marginTop: '16px',
                      padding: '14px',
                      background: '#1F2937',
                      color: 'white',
                      borderRadius: '10px',
                      textDecoration: 'none',
                      fontWeight: '600',
                      fontSize: '15px'
                    }}
                  >
                    <span style={{ fontSize: '18px' }}>🧭</span>
                    Get Directions
                  </a>
                </div>
              )}
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: '#6B7280' }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>👥</div>
              <p style={{ margin: 0, fontSize: '16px' }}>
                Join or create a group to find restaurants together!
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Profile Page Component
const ProfilePage = () => {
  const { user, refreshUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };
  
  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          await api.updatePhoto(reader.result);
          await refreshUser();
          showToast('Photo updated successfully!');
        } catch (error) {
          showToast(error.message, 'error');
        }
      };
      reader.readAsDataURL(file);
    }
  };
  
  const handleUpdateProfile = async (field, value) => {
    setLoading(true);
    try {
      await api.updateProfile({ [field]: value });
      await refreshUser();
      showToast('Profile updated!');
    } catch (error) {
      showToast(error.message, 'error');
    }
    setLoading(false);
  };
  
  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      
      {/* Profile Header */}
      <div style={{
        background: 'white',
        borderRadius: '24px',
        padding: '40px',
        marginBottom: '24px',
        boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
        textAlign: 'center'
      }}>
        <div style={{ position: 'relative', width: '120px', height: '120px', margin: '0 auto 20px' }}>
          <div style={{
            width: '120px',
            height: '120px',
            borderRadius: '50%',
            background: user?.photo
              ? `url(${user.photo}) center/cover`
              : 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
            backgroundSize: 'cover',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            fontSize: '48px',
            fontWeight: '700',
            border: '4px solid white',
            boxShadow: '0 8px 24px rgba(0,0,0,0.15)'
          }}>
            {!user?.photo && user?.name?.charAt(0)}
          </div>
          <label style={{
            position: 'absolute',
            bottom: '0',
            right: '0',
            width: '36px',
            height: '36px',
            background: '#D97706',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            border: '3px solid white',
            boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
          }}>
            <span style={{ fontSize: '16px' }}>📷</span>
            <input type="file" accept="image/*" onChange={handlePhotoUpload} style={{ display: 'none' }} />
          </label>
        </div>
        
        <h1 style={{
          fontSize: '28px',
          fontWeight: '700',
          color: '#1F2937',
          margin: '0 0 4px',
          fontFamily: '"Playfair Display", Georgia, serif'
        }}>
          {user?.name}
        </h1>
        <p style={{ color: '#6B7280', margin: '0 0 8px', fontSize: '16px' }}>{user?.email}</p>
        <p style={{ color: '#D97706', margin: 0, fontSize: '14px', fontWeight: '600' }}>{user?.company}</p>
      </div>
      
      {/* Settings */}
      <div style={{
        background: 'white',
        borderRadius: '20px',
        padding: '32px',
        marginBottom: '24px',
        boxShadow: '0 4px 24px rgba(0,0,0,0.08)'
      }}>
        <h2 style={{
          fontSize: '20px',
          fontWeight: '700',
          color: '#1F2937',
          margin: '0 0 24px',
          fontFamily: '"Playfair Display", Georgia, serif'
        }}>
          Preferences
        </h2>
        
        <div style={{ marginBottom: '24px' }}>
          <label style={{ display: 'block', marginBottom: '8px', color: '#374151', fontSize: '14px', fontWeight: '600' }}>
            Food Preference
          </label>
          <select
            value={user?.foodPreference || 'No Preference'}
            onChange={(e) => handleUpdateProfile('foodPreference', e.target.value)}
            disabled={loading}
            style={{
              width: '100%',
              padding: '14px 16px',
              border: '2px solid #E5E7EB',
              borderRadius: '10px',
              fontSize: '16px',
              outline: 'none',
              background: 'white'
            }}
          >
            {foodPreferences.map(pref => (
              <option key={pref} value={pref}>{pref}</option>
            ))}
          </select>
        </div>
        
        <div>
          <label style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginBottom: '12px',
            color: '#374151',
            fontSize: '14px',
            fontWeight: '600'
          }}>
            <span>Search Radius</span>
            <span style={{ color: '#D97706', fontWeight: '700', fontSize: '18px' }}>{user?.radius || 1.5} km</span>
          </label>
          <input
            type="range"
            min="0.5"
            max="5"
            step="0.1"
            value={user?.radius || 1.5}
            onChange={(e) => handleUpdateProfile('radius', parseFloat(e.target.value))}
            disabled={loading}
            style={{ width: '100%', height: '8px', accentColor: '#D97706', cursor: 'pointer' }}
          />
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginTop: '8px',
            fontSize: '12px',
            color: '#9CA3AF'
          }}>
            <span>0.5 km</span>
            <span>5 km</span>
          </div>
        </div>
      </div>
      
      {/* Visit History */}
      <div style={{
        background: 'white',
        borderRadius: '20px',
        padding: '32px',
        boxShadow: '0 4px 24px rgba(0,0,0,0.08)'
      }}>
        <h2 style={{
          fontSize: '20px',
          fontWeight: '700',
          color: '#1F2937',
          margin: '0 0 24px',
          fontFamily: '"Playfair Display", Georgia, serif'
        }}>
          Visit History
        </h2>
        
        {user?.visitHistory?.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {[...(user.visitHistory || [])].reverse().map((visit, index) => (
              <div
                key={index}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px',
                  padding: '16px',
                  background: '#F9FAFB',
                  borderRadius: '12px',
                  border: '1px solid #E5E7EB'
                }}
              >
                <div style={{
                  width: '48px',
                  height: '48px',
                  background: 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '24px'
                }}>
                  🍽️
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: '600', color: '#1F2937', fontSize: '16px' }}>
                    {visit.restaurant}
                  </div>
                  <div style={{ fontSize: '13px', color: '#6B7280', marginTop: '2px' }}>
                    {visit.cuisine} • {new Date(visit.date).toLocaleDateString('en-US', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric'
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '40px', color: '#9CA3AF' }}>
            <div style={{ fontSize: '48px', marginBottom: '12px' }}>📝</div>
            <p style={{ margin: 0 }}>No restaurant visits recorded yet.</p>
          </div>
        )}
      </div>
    </div>
  );
};

// Main App Component
const MainApp = () => {
  const { user, logout } = useAuth();
  const [currentPage, setCurrentPage] = useState('home');
  
  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(180deg, #FEF3C7 0%, #FDE68A 50%, #FBBF24 100%)',
      fontFamily: '"Source Sans Pro", -apple-system, sans-serif'
    }}>
      {/* Navigation */}
      <nav style={{
        background: 'rgba(255, 255, 255, 0.9)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid rgba(217, 119, 6, 0.2)',
        padding: '12px 24px',
        position: 'sticky',
        top: 0,
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '40px',
            height: '40px',
            background: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <span style={{ fontSize: '20px' }}>🍽️</span>
          </div>
          <span style={{
            fontSize: '24px',
            fontWeight: '700',
            color: '#1F2937',
            fontFamily: '"Playfair Display", Georgia, serif'
          }}>LunchSync</span>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            onClick={() => setCurrentPage('home')}
            style={{
              padding: '10px 20px',
              border: 'none',
              borderRadius: '8px',
              background: currentPage === 'home' ? '#D97706' : 'transparent',
              color: currentPage === 'home' ? 'white' : '#6B7280',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            Home
          </button>
          <button
            onClick={() => setCurrentPage('profile')}
            style={{
              padding: '10px 20px',
              border: 'none',
              borderRadius: '8px',
              background: currentPage === 'profile' ? '#D97706' : 'transparent',
              color: currentPage === 'profile' ? 'white' : '#6B7280',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            Profile
          </button>
          <button
            onClick={logout}
            style={{
              padding: '10px 20px',
              border: '2px solid #DC2626',
              borderRadius: '8px',
              background: 'transparent',
              color: '#DC2626',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.2s',
              marginLeft: '8px'
            }}
          >
            Logout
          </button>
        </div>
      </nav>
      
      {/* Main Content */}
      <main style={{ padding: '32px', maxWidth: '1400px', margin: '0 auto' }}>
        {currentPage === 'home' && <HomePage onNavigate={setCurrentPage} />}
        {currentPage === 'profile' && <ProfilePage />}
      </main>
      
      {/* Footer */}
      <footer style={{ textAlign: 'center', padding: '24px', color: '#92400E', fontSize: '14px' }}>
        <p style={{ margin: 0 }}>
          LunchSync © 2024 • Making team lunches easier, one meal at a time 🍽️
        </p>
      </footer>
    </div>
  );
};

// Root App with Auth Provider
export default function LunchSyncApp() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

function AppContent() {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(180deg, #FEF3C7 0%, #FDE68A 50%, #FBBF24 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <Spinner />
      </div>
    );
  }
  
  return user ? <MainApp /> : <AuthPage />;
}
