const express = require('express');
const Job = require('../models/Job');
const auth = require('../middleware/auth');
const router = express.Router();

// Get quick statistics
router.get('/', auth, async (req, res) => {
  try {
    const totalJobs = await Job.countDocuments();
    
    // Average score
    const avgScorePipeline = [
      { $group: { _id: null, avgScore: { $avg: '$score' } } }
    ];
    const avgResult = await Job.aggregate(avgScorePipeline);
    const avgScore = avgResult.length > 0 ? parseFloat(avgResult[0].avgScore.toFixed(1)) : 0;

    // Count by eligibility
    const eligibleCount = await Job.countDocuments({ eligible: true });
    
    // Count applied jobs (date_applied is not 'Pending')
    const appliedCount = await Job.countDocuments({
      date_applied: { $ne: 'Pending', $exists: true }
    });
    
    // Work style breakdown
    const workStyles = await Job.aggregate([
      { $group: { _id: '$work_style', count: { $sum: 1 } } }
    ]);

    // Map work styles breakdown
    const styleBreakdown = {};
    workStyles.forEach(style => {
      if (style._id) {
        styleBreakdown[style._id] = style.count;
      } else {
        styleBreakdown['Unknown'] = style.count;
      }
    });

    // Count connect_request status breakdown
    const connectStatusCounts = {
      notApplied: await Job.countDocuments({ connect_request: 'In Development' }),
      applied: await Job.countDocuments({ connect_request: 'Applied' }),
      awaiting: await Job.countDocuments({ connect_request: 'Awaiting' }),
      notInterested: await Job.countDocuments({ connect_request: 'No Interested' })
    };

    res.json({
      totalJobs,
      appliedCount,
      avgScore,
      eligibleCount,
      styleBreakdown,
      connectStatusCounts
    });
  } catch (error) {
    console.error('Error fetching statistics:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

module.exports = router;
