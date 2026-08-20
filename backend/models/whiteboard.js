const mongoose = require('mongoose');

const drawingSchema = new mongoose.Schema({
  whiteboardId: { 
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Whiteboard', // Reference to a Whiteboard (if you have multiple whiteboards)
    required: true, 
    unique: false 
  },
  simplifiedPoints: [{
    _id: false,  // Optional: Disable individual point IDs to reduce overhead
    x: { type: Number, required: true },
    y: { type: Number, required: true }
  }],
  color: { 
    type: String, 
    default: '#000000'  // Color used for drawing, default is black
  },
  lineWidth: {
    type: Number,
    default: 2.5  // Line width for drawing, default is 2
  }
});



const whiteboard = mongoose.model('whiteboard', drawingSchema);

module.exports = whiteboard;
