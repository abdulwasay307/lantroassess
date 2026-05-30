import mongoose from 'mongoose';

const TestSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Test title is required'],
      trim: true,
    },
    duration: {
      type: Number,
      required: [true, 'Test duration (in minutes) is required'],
      min: [5, 'Test duration must be at least 5 minutes'],
      default: 60,
    },
    problems: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Problem',
      },
    ],
    candidates: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Candidate',
      },
    ],
    active: {
      type: Boolean,
      default: true,
    },
    antiCheatingConfig: {
      fullscreenRequired: { type: Boolean, default: true },
      tabSwitchLimit: { type: Number, default: 3 },
      preventCopyPaste: { type: Boolean, default: true },
      webcamPlaceholder: { type: Boolean, default: false },
    },
    scoringRules: {
      pointsPerProblem: { type: Number, default: 100 },
    },
  },
  { timestamps: true }
);

export default mongoose.model('Test', TestSchema);
