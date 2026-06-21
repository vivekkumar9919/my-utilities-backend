const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5001;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = process.env.DB_NAME || 'linkedin_jobs';
const COLLECTION_NAME = process.env.COLLECTION_NAME || 'applied_jobs';

app.use(cors());
app.use(express.json());

let dbClient = null;

// Connect to MongoDB
async function connectDB() {
  try {
    dbClient = new MongoClient(MONGODB_URI);
    await dbClient.connect();
    console.log(`Connected to MongoDB at ${MONGODB_URI}`);
    const db = dbClient.db(DB_NAME);
    // Ping to check connection
    await db.command({ ping: 1 });
    console.log(`Successfully pinged database: ${DB_NAME}`);
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error);
    process.exit(1);
  }
}

// Get collection reference
function getCollection() {
  if (!dbClient) {
    throw new Error('Database not connected');
  }
  return dbClient.db(DB_NAME).collection(COLLECTION_NAME);
}

// API Routes

// Get all jobs with sorting
app.get('/api/jobs', async (req, res) => {
  try {
    const { sortBy = 'score', sortOrder = 'desc', search = '', status = 'all', connectStatus = 'all', minScore = 'all', eligibility = 'all' } = req.query;
    const collection = getCollection();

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
    // 1 for ascending, -1 for descending
    const order = sortOrder === 'asc' ? 1 : -1;
    const sortConfig = {};
    
    if (sortBy) {
      sortConfig[sortBy] = order;
      // Secondary sort to ensure deterministic ordering (e.g. by date_listed or _id)
      if (sortBy !== 'date_listed') {
        sortConfig['date_listed'] = -1;
      }
    } else {
      sortConfig['score'] = -1;
    }

    const jobs = await collection.find(filter).sort(sortConfig).toArray();
    res.json(jobs);
  } catch (error) {
    console.error('Error fetching jobs:', error);
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
});

// Get quick statistics
app.get('/api/stats', async (req, res) => {
  try {
    const collection = getCollection();
    const totalJobs = await collection.countDocuments();
    
    // Average score
    const avgScorePipeline = [
      { $group: { _id: null, avgScore: { $avg: '$score' } } }
    ];
    const avgResult = await collection.aggregate(avgScorePipeline).toArray();
    const avgScore = avgResult.length > 0 ? parseFloat(avgResult[0].avgScore.toFixed(1)) : 0;

    // Count by eligibility
    const eligibleCount = await collection.countDocuments({ eligible: true });
    
    // Count applied jobs (date_applied is not 'Pending')
    const appliedCount = await collection.countDocuments({
      date_applied: { $ne: 'Pending', $exists: true }
    });
    
    // Work style breakdown
    const workStyles = await collection.aggregate([
      { $group: { _id: '$work_style', count: { $sum: 1 } } }
    ]).toArray();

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
      notApplied: await collection.countDocuments({ connect_request: 'In Development' }),
      applied: await collection.countDocuments({ connect_request: 'Applied' }),
      awaiting: await collection.countDocuments({ connect_request: 'Awaiting' }),
      notInterested: await collection.countDocuments({ connect_request: 'No Interested' })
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

// Update a job application (generic updates for date_applied, connect_request, etc.)
app.patch('/api/jobs/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { date_applied, connect_request } = req.body;

    const collection = getCollection();
    
    let query = {};
    try {
      query = {
        $or: [
          { _id: new ObjectId(id) },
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

    const result = await collection.updateOne(query, { $set: updateFields });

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
app.delete('/api/jobs/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const collection = getCollection();

    let query = {};
    try {
      query = {
        $or: [
          { _id: new ObjectId(id) },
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

    const result = await collection.deleteOne(query);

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
app.post('/api/jobs/bulk-delete', async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'No job IDs provided for deletion' });
    }
    
    const collection = getCollection();
    
    const orClauses = [];
    ids.forEach(id => {
      try {
        orClauses.push({ _id: new ObjectId(id) });
      } catch (e) {
        orClauses.push({ _id: id });
      }
      orClauses.push({ job_id: id });
    });

    const result = await collection.deleteMany({ $or: orClauses });

    res.json({ success: true, deletedCount: result.deletedCount, message: `Successfully deleted ${result.deletedCount} jobs` });
  } catch (error) {
    console.error('Error bulk deleting job applications:', error);
    res.status(500).json({ error: 'Failed to delete job applications' });
  }
});

// Start the server after DB connection
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Backend server is running on port ${PORT}`);
  });
});
