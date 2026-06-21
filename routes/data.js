const express = require('express');
const Section = require('../models/Section');
const auth = require('../middleware/auth');
const router = express.Router();

// Get all sections for user
router.get('/sections', auth, async (req, res) => {
  try {
    const sections = await Section.find({ userId: req.userId }).sort({ createdAt: -1 });
    res.json(sections);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Create a section
router.post('/sections', auth, async (req, res) => {
  try {
    const { title, category } = req.body;
    const section = new Section({
      userId: req.userId,
      title,
      category: category || 'General',
      items: []
    });
    await section.save();
    res.status(201).json(section);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete a section
router.delete('/sections/:id', auth, async (req, res) => {
  try {
    const section = await Section.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!section) return res.status(404).json({ message: 'Section not found' });
    res.json({ message: 'Section deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Add item to section
router.post('/sections/:id/items', auth, async (req, res) => {
  try {
    const { label, value } = req.body;
    const section = await Section.findOne({ _id: req.params.id, userId: req.userId });
    if (!section) return res.status(404).json({ message: 'Section not found' });

    section.items.push({ label, value });
    await section.save();
    res.status(201).json(section);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete item from section
router.delete('/sections/:sectionId/items/:itemId', auth, async (req, res) => {
  try {
    const section = await Section.findOne({ _id: req.params.sectionId, userId: req.userId });
    if (!section) return res.status(404).json({ message: 'Section not found' });

    section.items = section.items.filter(item => item._id.toString() !== req.params.itemId);
    await section.save();
    res.json(section);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
