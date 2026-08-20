import React, { useEffect, useRef, useState } from 'react';
import socketIO from 'socket.io-client';
import './App.css';

function Whiteboard() {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [socket, setSocket] = useState(null);
  const lastMousePos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    
    // Initialize socket connection
    const newSocket = socketIO.connect('http://localhost:4000');
    setSocket(newSocket);

    // Listen for incoming drawing events from the server
    newSocket.on('draw', (data) => {
      const ctx = canvasRef.current.getContext('2d');
      const { fromX, fromY, toX, toY } = data;

      // Call drawOnCanvas to draw based on the received data
      if(!(toX===0 && toY===0)){
        drawOnCanvas(ctx, fromX, fromY, toX, toY, 'black');
      }

    });


    newSocket.on('loadDrawings', (allPoints) => {
      const ctx = canvasRef.current.getContext('2d');
      
      // allPoints.forEach((drawing,index) => {
      //   drawing.simplifiedPoints.forEach((point, index) => {
      //     if (index >0) {
      //       drawOnCanvas(ctx, drawing.simplifiedPoints[index - 1].x, drawing.simplifiedPoints[index - 1].y, point.x, point.y, drawing.color);
      //     }
      //   });
      // });
 
      let prevPoint = null; // Initialize prevPoint to null
      allPoints.forEach((drawing) => {

        if (prevPoint!=null && drawing.simplifiedPoints.length > 1 && drawing.simplifiedPoints[1].x === 0 && drawing.simplifiedPoints[1].y === 0 ) {
          drawOnCanvas(ctx, prevPoint.x, prevPoint.y, drawing.simplifiedPoints[0].x, drawing.simplifiedPoints[0].y, drawing.color);
          prevPoint = null; // Reset prevPoint
          return; // Skip to the next drawing
        }

        drawing.simplifiedPoints.forEach((point, index) => {
          
          if (index === 0) {
            if (prevPoint!=null){
              drawOnCanvas(ctx, prevPoint.x, prevPoint.y, point.x, point.y, drawing.color);
            }

          } else {
            // For subsequent points, draw a line from the previous point to the current point
            drawOnCanvas(ctx, drawing.simplifiedPoints[index - 1].x, drawing.simplifiedPoints[index - 1].y, point.x, point.y, drawing.color);
            prevPoint = point; // Update prevPoint to the current point for the next iteration
          }

        });
      });
 
    });

    // Cleanup function to avoid memory leaks
    return () => {
      newSocket.disconnect();
    };
  }, []);

  // Handle the start of drawing
  const handleMouseDown = (event) => {
    setIsDrawing(true);
    const rect = canvasRef.current.getBoundingClientRect();
    socket.emit('draw', {
      fromX: event.clientX-rect.left,
      fromY: event.clientY-rect.top,
      toX: event.clientX-rect.left,
      toY: event.clientY-rect.top,
    });
    lastMousePos.current.x = event.clientX - rect.left;
    lastMousePos.current.y = event.clientY - rect.top;
  };

  // Handle the end of drawing
  const handleMouseUp = () => {
    setIsDrawing(false);
    socket.emit('draw', {
      fromX: lastMousePos.current.x,
      fromY: lastMousePos.current.y,
      toX: 0,
      toY: 0,
    });
  };

  // Handle the drawing process
  const handleMouseMove = (event) => {
    if (!isDrawing) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
  
    // Get the new mouse position
    const currentX = event.clientX - rect.left;
    const currentY = event.clientY - rect.top;
  
    // Call drawOnCanvas to draw locally
    drawOnCanvas(ctx, lastMousePos.current.x, lastMousePos.current.y, currentX, currentY, 'black');
  
    // Emit the drawing data to the server
    socket.emit('draw', {
      fromX: lastMousePos.current.x,
      fromY: lastMousePos.current.y,
      toX: currentX,
      toY: currentY,
    });
  
    // Update the last mouse position
    lastMousePos.current.x = currentX;
    lastMousePos.current.y = currentY;
  };

  // Function to draw on the canvas
  const drawOnCanvas = (ctx, fromX, fromY, toX, toY, color = 'black') => {
    ctx.lineWidth = 2.5; // Adjust line width as needed
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = color; // Use the color parameter
  
    ctx.beginPath();
    ctx.moveTo(fromX, fromY); 
    ctx.lineTo(toX, toY); 
    ctx.stroke();
  };


  return (
    <div className="App">
      <h1>Whiteboard</h1>
      <canvas
        ref={canvasRef}
        width="800"
        height="600"
        style={{ border: '2px solid black' }}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseMove={handleMouseMove}
      />
    </div>
  );
}

export default Whiteboard;
