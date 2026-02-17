const mongoose = require("mongoose");

const getEnvBoolean = (value, defaultValue) => {
  if (value === undefined) return defaultValue;
  return String(value).toLowerCase() === "true";
};

const isDbRequired = () =>
  getEnvBoolean(process.env.REQUIRE_DB, process.env.NODE_ENV === "production");

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return true;
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    if (isDbRequired()) {
      throw new Error("MongoDB is required but connection failed.");
    }
    console.warn("Running in fallback mode without MongoDB.");
    return false;
  }
};

module.exports = connectDB;
