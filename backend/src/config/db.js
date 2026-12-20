const mongoose = require('mongoose');

// Opens the connection to MongoDB. Rejects if the database can't be reached.
module.exports = async function connectDB() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('MongoDB connected');
};
