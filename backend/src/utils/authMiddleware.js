import jwt from 'jsonwebtoken';

export const protectAdmin = (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, token missing' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'super_secret_jwt_key_lantrotech_2026');

    if (decoded.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden: Admin access only' });
    }

    req.user = decoded;
    next();
  } catch (error) {
    console.error('Admin Auth Middleware Error:', error.message);
    return res.status(401).json({ message: 'Not authorized, token invalid or expired' });
  }
};

export const protectCandidate = (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, token missing' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'super_secret_jwt_key_lantrotech_2026');

    if (decoded.role !== 'candidate') {
      return res.status(403).json({ message: 'Forbidden: Candidate access only' });
    }

    req.candidate = decoded;
    next();
  } catch (error) {
    console.error('Candidate Auth Middleware Error:', error.message);
    return res.status(401).json({ message: 'Not authorized, test session expired' });
  }
};
