import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Candidate from '../models/Candidate.js';
import Test from '../models/Test.js';

// Helper to create JWT Token
const generateToken = (payload, expiresIn = '6h') => {
  return jwt.sign(payload, process.env.JWT_SECRET || 'super_secret_jwt_key_lantrotech_2026', {
    expiresIn,
  });
};

/**
 * Admin Login
 */
export const adminLogin = async (req, res) => {
  const { email, password } = req.body;

  try {
    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide email and password' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = generateToken({ id: user._id, role: 'admin' });

    res.status(200).json({
      token,
      admin: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: 'admin',
      },
    });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
};

/**
 * Candidate Login
 */
export const candidateLogin = async (req, res) => {
  const { email, token } = req.body;

  try {
    if (!email || !token) {
      return res.status(400).json({ message: 'Please provide email and test token' });
    }

    const candidate = await Candidate.findOne({ email: email.toLowerCase().trim(), token: token.trim() });
    if (!candidate) {
      return res.status(401).json({ message: 'Invalid email or test token' });
    }

    // Verify test is active
    const test = await Test.findById(candidate.testId);
    if (!test || !test.active) {
      return res.status(403).json({ message: 'This test is inactive or has been deleted' });
    }

    // Check candidate status
    if (candidate.status === 'completed') {
      return res.status(403).json({ message: 'You have already completed and submitted this test.' });
    }
    if (candidate.status === 'disqualified') {
      return res.status(403).json({ message: 'You have been disqualified from this test due to suspicious activity.' });
    }

    const jwtToken = generateToken({
      id: candidate._id,
      testId: candidate.testId,
      role: 'candidate',
    }, `${test.duration + 30}m`); // Give candidate duration + 30m grace buffer

    res.status(200).json({
      token: jwtToken,
      candidate: {
        id: candidate._id,
        email: candidate.email,
        testId: candidate.testId,
        role: 'candidate',
        testDuration: test.duration,
        antiCheatingConfig: test.antiCheatingConfig,
        testStarted: candidate.testStarted,
        status: candidate.status,
      },
    });
  } catch (error) {
    console.error('Candidate login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
};
