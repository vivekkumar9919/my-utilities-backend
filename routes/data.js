const express = require('express');
const Section = require('../models/Section');
const auth = require('../middleware/auth');
const router = express.Router();

// Get all sections for user
router.get('/sections', auth, async (req, res) => {
  try {
    const sections = await Section.find({ userId: req.userId }).sort({ order: 1, createdAt: -1 });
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

// Reorder sections
router.put('/sections/reorder', auth, async (req, res) => {
  try {
    const { sectionIds } = req.body; // array of section IDs in the new order
    if (!Array.isArray(sectionIds)) return res.status(400).json({ message: 'Invalid payload' });

    // Update each section's order field in bulk
    const bulkOps = sectionIds.map((id, index) => ({
      updateOne: {
        filter: { _id: id, userId: req.userId },
        update: { $set: { order: index } }
      }
    }));

    if (bulkOps.length > 0) {
      await Section.bulkWrite(bulkOps);
    }
    
    res.json({ message: 'Sections reordered successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Update a section
router.patch('/sections/:id', auth, async (req, res) => {
  try {
    const { title, category } = req.body;
    const section = await Section.findOne({ _id: req.params.id, userId: req.userId });
    if (!section) return res.status(404).json({ message: 'Section not found' });

    if (title !== undefined) section.title = title;
    if (category !== undefined) section.category = category;

    await section.save();
    res.json(section);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Add item to section
router.post('/sections/:id/items', auth, async (req, res) => {
  try {
    const { label, value, tag } = req.body;
    const section = await Section.findOne({ _id: req.params.id, userId: req.userId });
    if (!section) return res.status(404).json({ message: 'Section not found' });

    section.items.push({ label, value, tag });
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

// Update item in section
router.patch('/sections/:sectionId/items/:itemId', auth, async (req, res) => {
  try {
    const { label, value, tag } = req.body;
    const section = await Section.findOne({ _id: req.params.sectionId, userId: req.userId });
    if (!section) return res.status(404).json({ message: 'Section not found' });

    const item = section.items.id(req.params.itemId);
    if (!item) return res.status(404).json({ message: 'Item not found' });

    if (label !== undefined) item.label = label;
    if (value !== undefined) item.value = value;
    if (tag !== undefined) item.tag = tag;

    await section.save();
    res.json(section);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
