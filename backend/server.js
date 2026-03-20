const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Serve your frontend files
app.use(express.static(path.join(__dirname, '../frontend')));

// API routes
app.use('/api/chat',      require('./routes/chat'));
app.use('/api/events',    require('./routes/events'));
app.use('/api/deadlines', require('./routes/deadlines'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));