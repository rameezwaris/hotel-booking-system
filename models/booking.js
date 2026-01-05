const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    name:     { type: String, required: true, trim: true },
    email:    { type: String, required: true, lowercase: true, trim: true },
    checkin:  { type: Date,   required: true },
    checkout: { type: Date,   required: true },
    roomType: { type: String, required: true, enum: ["Deluxe Room", "Suite", "Family Room"] }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Booking", bookingSchema);
