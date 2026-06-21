const express = require('express');
const mongoose = require('mongoose');
const Job = require('../models/Job');
const auth = require('../middleware/auth');

const router = express.Router();

// Get all jobs with sorting
router.get('/', auth, async (req, res) => {
  try {
    const { sortBy = 'score', sortOrder = 'desc', search = '', status = 'all', connectStatus = 'all', minScore = 'all', eligibility = 'all' } = req.query;

    // Build query filter
    const filter = {};
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { skills: { $regex: search, $options: 'i' } },
        { work_location: { $regex: search, $options: 'i' } }
      ];
    }

    // Apply status filter (by date_applied)
    if (status === 'applied') {
      filter.date_applied = { $ne: 'Pending', $exists: true };
    } else if (status === 'pending') {
      filter.date_applied = 'Pending';
    }

    // Apply connectStatus filter (by connect_request)
    if (connectStatus !== 'all') {
      filter.connect_request = connectStatus;
    }

    // Apply minScore filter
    if (minScore !== 'all') {
      const minScoreValue = parseFloat(minScore);
      if (!isNaN(minScoreValue)) {
        filter.score = { $gte: minScoreValue };
      }
    }

    // Apply eligibility filter
    if (eligibility === 'eligible') {
      filter.eligible = true;
    } else if (eligibility === 'not_eligible') {
      filter.eligible = { $ne: true };
    }

    // Determine sort config
    const order = sortOrder === 'asc' ? 1 : -1;
    const sortConfig = {};
    
    if (sortBy) {
      sortConfig[sortBy] = order;
      if (sortBy !== 'date_listed') {
        sortConfig['date_listed'] = -1;
      }
    } else {
      sortConfig['score'] = -1;
    }

    const jobs = await Job.find(filter).sort(sortConfig);
    res.json(jobs);
  } catch (error) {
    console.error('Error fetching jobs:', error);
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
});

// Update a job application
router.patch('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { date_applied, connect_request } = req.body;

    let query = {};
    try {
      query = {
        $or: [
          { _id: new mongoose.Types.ObjectId(id) },
          { job_id: id }
        ]
      };
    } catch (err) {
      query = {
        $or: [
          { _id: id },
          { job_id: id }
        ]
      };
    }

    const updateFields = {};
    if (date_applied !== undefined) updateFields.date_applied = date_applied;
    if (connect_request !== undefined) updateFields.connect_request = connect_request;

    if (Object.keys(updateFields).length === 0) {
      return res.status(400).json({ error: 'No valid fields provided for update' });
    }

    const result = await Job.updateOne(query, { $set: updateFields });

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Job application not found' });
    }

    res.json({ success: true, updatedFields: updateFields });
  } catch (error) {
    console.error('Error updating job application:', error);
    res.status(500).json({ error: 'Failed to update job application' });
  }
});

// Delete a job application
router.delete('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;

    let query = {};
    try {
      query = {
        $or: [
          { _id: new mongoose.Types.ObjectId(id) },
          { job_id: id }
        ]
      };
    } catch (err) {
      query = {
        $or: [
          { _id: id },
          { job_id: id }
        ]
      };
    }

    const result = await Job.deleteOne(query);

    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Job application not found' });
    }

    res.json({ success: true, message: 'Job application deleted successfully' });
  } catch (error) {
    console.error('Error deleting job application:', error);
    res.status(500).json({ error: 'Failed to delete job application' });
  }
});

// Bulk delete job applications
router.post('/bulk-delete', auth, async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'No job IDs provided for deletion' });
    }
    
    const orClauses = [];
    ids.forEach(id => {
      try {
        orClauses.push({ _id: new mongoose.Types.ObjectId(id) });
      } catch (e) {
        orClauses.push({ _id: id });
      }
      orClauses.push({ job_id: id });
    });

    const result = await Job.deleteMany({ $or: orClauses });

    res.json({ success: true, deletedCount: result.deletedCount, message: `Successfully deleted ${result.deletedCount} jobs` });
  } catch (error) {
    console.error('Error bulk deleting job applications:', error);
    res.status(500).json({ error: 'Failed to delete job applications' });
  }
});

module.exports = router;
