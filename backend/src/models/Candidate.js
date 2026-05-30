import mongoose from 'mongoose';

const DraftCodeSchema = new mongoose.Schema({
  problemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Problem',
    required: true,
  },
  language: { type: String, required: true },
  code: { type: String, default: '' },
  updatedAt: { type: Date, default: Date.now },
});

const ViolationSchema = new mongoose.Schema({
  type: { type: String, required: true }, // 'tab_switch', 'fullscreen_exit', 'copy_paste', etc.
  description: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
});

const ProctoringVideoSchema = new mongoose.Schema({
  url: { type: String, required: true },
  publicId: { type: String, required: true },
  uploadedAt: { type: Date, default: Date.now },
  durationSeconds: { type: Number, default: 0 },
});

const CandidateSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Candidate email is required'],
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please use a valid email address'],
    },
    token: {
      type: String,
      required: true,
      unique: true,
    },
    testId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Test',
      required: true,
    },
    status: {
      type: String,
      enum: ['invited', 'testing', 'completed', 'disqualified'],
      default: 'invited',
    },
    startTime: {
      type: Date,
    },
    endTime: {
      type: Date,
    },
    score: {
      type: Number,
      default: 0,
    },
    testStarted: {
      type: Boolean,
      default: false,
    },
    warnings: {
      type: Number,
      default: 0,
    },
    violationLogs: [ViolationSchema],
    draftCode: [DraftCodeSchema],
    proctoringVideos: [ProctoringVideoSchema],
  },
  { timestamps: true }
);

export default mongoose.model('Candidate', CandidateSchema);
