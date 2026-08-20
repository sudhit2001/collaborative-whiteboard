const mongoose = require('mongoose');
const whiteboard = require('./models/whiteboard');
const express = require('express');
const app = express();
const PORT = 4000;
const http = require('http');
const cors = require('cors');
const socketIO = require('socket.io');
const redis =require('redis');
const { promisify } = require('util');

// MongoDB connection URI
const mongoURI = 'mongodb://localhost:27017/whiteboard';
const whiteboardId = new mongoose.Types.ObjectId('64a7c50f1c001a4b0bafc123');

// Connect to MongoDB
mongoose.connect(mongoURI).then(() => {
  console.log("Connected to MongoDB");
}).catch((err) => {
  console.error("Failed to connect to MongoDB", err);
});


const redisClient = redis.createClient({
  url: 'redis://127.0.0.1:6379'
});

// Set and get a key to test
redisClient.connect()
    .then(()=> console.log("Redis"))
    .catch(err => {
        console.log('Error occurred while connecting to Redis server:', err);
    });

app.use(cors());

const server = http.createServer(app);
const io = socketIO(server, {
  cors: {
    origin: 'http://localhost:3000', // Frontend URL
    methods: ['GET', 'POST'],
  },
});

app.use(cors());

app.get('/api', (req, res) => {
  res.json({ message: 'Hello world' });
});


async function dumpRedisToMongo() {
  const list = await redisClient.lRange(whiteboardId.toString(), 0, -1);
  console.log("list");  // Debugging log to see if keys are fetched
  
  if (!list || list.length === 0) {
    console.log('No points found in Redis.');
    return;
  }

  const reversedList = list.reverse();
  
  const bulkDrawings = reversedList.map(value => {
    const parsedValue = JSON.parse(value); // Assuming the value is stored as JSON string
    
    return {
      whiteboardId: parsedValue.whiteboardId,
      simplifiedPoints: parsedValue.simplifiedPoints,
      color: parsedValue.color,
      lineWidth: parsedValue.lineWidth
    };
  });

  // Perform bulk insert into MongoDB
  await whiteboard.insertMany(bulkDrawings);

  // Clear the Redis list after successful insert
  await redisClient.del(whiteboardId.toString());

  // for (const value of reversedList) {
  //   const parsedValue = JSON.parse(value); // Assuming the value is stored as JSON string
    
  //   // Create a new whiteboard instance with the parsed value
  //   const newDrawing = new whiteboard({
  //     whiteboardId: parsedValue.whiteboardId,
  //     simplifiedPoints: parsedValue.simplifiedPoints,
  //     color: parsedValue.color,
  //     lineWidth: parsedValue.lineWidth
  //   });
    
  //   // Save the new drawing to MongoDB
  //   await newDrawing.save();
    
  //   await redisClient.lPop(whiteboardId.toString());
  // }

}

// Schedule the function to run every 1 minute
setInterval(dumpRedisToMongo, 5000);


let rediskey=0;

// Listen for incoming Socket.IO connections
io.on('connection', (socket) => {
  console.log(`⚡: ${socket.id} user connected`);

  let pointCounter = -1;

  whiteboard.find()
  .then(drawings => {
    const allPoints = drawings.map(drawing => ({
      simplifiedPoints: drawing.simplifiedPoints,
      color: drawing.color,
      lineWidth: drawing.lineWidth
    }));

    // Send all points to the newly connected client
    socket.emit('loadDrawings', allPoints);
  })
  .catch(err => {
    console.error('Error fetching drawings:', err);
  });

  // Listen for 'draw' events from clients
  socket.on('draw', (data) => {
    console.log(data);
    pointCounter++;
    if( data.toX==0 && data.toY==0){
      pointCounter=-1;
      const points = [
        { x: data.fromX, y: data.fromY },
        { x: data.toX, y: data.toY }
      ];

      const newDrawing = new whiteboard({
        whiteboardId: whiteboardId,
        simplifiedPoints:points,
        color: '#000000', 
        lineWidth: 2.5  
      });


      // rediskey++; // or use a unique identifier

      // // Save the drawing in Redis
      // redisClient.set(rediskey.toString(),JSON.stringify(newDrawing), (err, reply) => {
      //     if (err) {
      //         console.error('Error saving drawing in Redis:', err);
      //     } else {
      //         console.log('Drawing saved in Redis with key:', rediskey);
      //     }
      // });

      redisClient.lPush(whiteboardId.toString(),JSON.stringify(newDrawing));

      // newDrawing.save()
      // .then(() => {
      //   console.log('Drawing saved successfully');
      // })
      // .catch((error) => {
      //   console.error('Error saving drawing:', error);
      // });
    }else{
      if(pointCounter%10==0){
        const points = [
          { x: data.fromX, y: data.fromY },
          { x: data.toX, y: data.toY }
        ];
  
        const newDrawing = new whiteboard({
          whiteboardId: whiteboardId,
          simplifiedPoints:points,
          color: '#000000', 
          lineWidth: 2.5  
        });

      //   rediskey++; // or use a unique identifier

      // // Save the drawing in Redis
      //   redisClient.set(rediskey.toString(),JSON.stringify(newDrawing), (err, reply) => {
      //       if (err) {
      //           console.error('Error saving drawing in Redis:', err);
      //       } else {
      //           console.log('Drawing saved in Redis with key:', rediskey);
      //       }
      //   });

        redisClient.lPush(whiteboardId.toString(),JSON.stringify(newDrawing));

        // newDrawing.save()
        // .then(() => {
        //   console.log('Drawing saved successfully');
        // })
        // .catch((error) => {
        //   console.error('Error saving drawing:', error);
        // });

      }

    }


    socket.broadcast.emit('draw', data);
  });

  // Handle user disconnect
  socket.on('disconnect', () => {
    console.log('🔥: A user disconnected');
  });
});


server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});