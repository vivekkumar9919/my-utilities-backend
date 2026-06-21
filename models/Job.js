const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema({
  job_id: { type: String, required: true },
  title: String,
  company: String,
  work_location: String,
  work_style: String,
  experience_required: String,
  skills: String,
  hr_name: String,
  hr_link: String,
  resume: String,
  reposted: String,
  date_listed: String,
  date_applied: { type: String, default: 'Pending' },
  job_link: String,
  application_link: String,
  connect_request: { type: String, default: 'In Development' },
  score: Number,
  eligible: Boolean,
  score_reason: String,
  description: String,
  questions_list: mongoose.Schema.Types.Mixed
}, { 
  strict: false, // Important to allow fields populated by external scripts
  collection: process.env.COLLECTION_NAME || 'applied_jobs'
});

module.exports = mongoose.model('Job', jobSchema);
