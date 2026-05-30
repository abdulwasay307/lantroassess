import mongoose from 'mongoose';

const ExampleSchema = new mongoose.Schema({
  input: { type: String, required: true },
  output: { type: String, required: true },
  explanation: { type: String },
});

const StarterCodeSchema = new mongoose.Schema({
  language: { type: String, required: true }, // 'javascript' or 'python'
  code: { type: String, required: true },
  driver: { type: String }, // Driver code template
});

const TestCaseSchema = new mongoose.Schema({
  input: { type: String, required: true },
  expectedOutput: { type: String, required: true },
  isHidden: { type: Boolean, default: false },
});

const ProblemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Problem title is required'],
      trim: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      required: [true, 'Difficulty is required'],
      default: 'easy',
    },
    description: {
      type: String,
      required: [true, 'Problem description is required'],
    },
    constraints: [{ type: String }],
    inputFormat: { type: String },
    outputFormat: { type: String },
    examples: [ExampleSchema],
    starterCode: [StarterCodeSchema],
    testCases: [TestCaseSchema],
  },
  { timestamps: true }
);

export default mongoose.model('Problem', ProblemSchema);
