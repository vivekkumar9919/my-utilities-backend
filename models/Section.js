const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  label: { type: String, required: true },
  value: { type: String, required: true },
  tag: { type: String, trim: true }
});

const sectionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: true
  },
  category: {
    type: String,
    default: 'General',
    trim: true
  },
  order: {
    type: Number,
    default: 0
  },
  items: [itemSchema]
}, { timestamps: true });

module.exports = mongoose.model('Section', sectionSchema);
