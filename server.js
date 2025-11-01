const express = require("express");
const path = require("path");
const mongoose = require("mongoose");


require("dotenv").config(); // ✅ loads .env file variables

const app = express();

PORT=4000



// ✅ MongoDB Connection using .env variable
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log("✅ Connected to MongoDB Atlas"))
  .catch(err => console.error("❌ MongoDB connection error:", err));



app.use(express.urlencoded({ extended: true }));

// Serve static files (CSS, images, etc.) from the "public" folder
app.use(express.static("public"));

// Route for homepage - serve the index.html file
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "index.html"));
});
// Route for Rooms page
app.get("/rooms", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "rooms.html"));
});


// Contact page (show form)
app.get("/contact", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "contact.html"));
});

// Contact form submission → save to MongoDB
app.post("/contact", async (req, res) => {
  try {
    const { name, email, message } = req.body;

    // basic validation
    if (!name || !email || !message || message.trim().length < 5) {
      return res
        .status(400)
        .send("<h3>Please fill all fields (message at least 5 characters).</h3><a href='/contact'>Go back</a>");
    }

    // load model (lowercase path to avoid Windows casing issues)
    const Contact = require("./models/contact");

    // create and save
    const contact = new Contact({ name, email, message });
    await contact.save();

    // simple confirmation page
    res.send(`
      <h2 style="font-family: Arial; text-align: center; margin-top: 50px;">
        ✅ Thanks, ${name}!<br>Your message has been sent. We'll get back to you at <strong>${email}</strong>.
        <br><a href="/" style="display:inline-block;margin-top:20px;color:blue;">Back to Home</a>
      </h2>
    `);
  } catch (err) {
    console.error("Error saving contact message:", err);
    res.status(500).send("<h3>Sorry, something went wrong.</h3><a href='/contact'>Go back</a>");
  }
});


// Route to show the booking form
app.get("/booking", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "booking.html"));
});

// Route to handle booking form submission
app.post("/booking", async (req, res) => {
  try {
    const { name, email, checkin, checkout, roomType } = req.body;

    // --- basic required fields ---
    if (!name || !email || !checkin || !checkout || !roomType) {
      return res.status(400).send("<h3>Missing required fields.</h3><a href='/booking'>Go back</a>");
    }



        // --- name + email validation ---
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const nameOk  = name.trim().length >= 2 && name.trim().length <= 80;

    if (!emailOk) {
      return res.status(400).send("<h3>Invalid email format.</h3><a href='/booking'>Go back</a>");
    }
    if (!nameOk) {
      return res.status(400).send("<h3>Name must be 2–80 characters.</h3><a href='/booking'>Go back</a>");
    }


    // --- server-side date validation ---
    const inDate  = new Date(checkin);
    const outDate = new Date(checkout);

    // normalize to midnight to avoid timezone edge-cases
    inDate.setHours(0,0,0,0);
    outDate.setHours(0,0,0,0);

    const today = new Date();
    today.setHours(0,0,0,0);

    // disallow past check-in
    if (inDate < today) {
      return res.status(400).send("<h3>Check-in cannot be in the past.</h3><a href='/booking'>Go back</a>");
    }

    // checkout must be at least 1 day after check-in
    if (outDate <= inDate) {
      return res.status(400).send("<h3>Checkout must be after check-in.</h3><a href='/booking'>Go back</a>");
    }

    // --- save to MongoDB ---
    const Booking = require("./models/booking"); // keep lowercase path
    const booking = new Booking({
      name,
      email,
      checkin: inDate,
      checkout: outDate,
      roomType
    });

    await booking.save();

    res.send(`
      <h2 style="font-family: Arial; text-align: center; margin-top: 50px;">
        ✅ Thank you, ${name}!<br>Your booking for a <strong>${roomType}</strong> has been saved.<br>
        <a href="/" style="display: inline-block; margin-top: 20px; color: blue;">Back to Home</a>
      </h2>
    `);
  } catch (err) {
    console.error("Error saving booking:", err);
    res.status(500).send("<h3>Sorry, something went wrong. Please try again.</h3><a href='/booking'>Go back</a>");
  }
});

// Admin: view all bookings (simple table)
app.get("/admin/bookings", async (req, res) => {
  try {
    const Booking = require("./models/booking"); // using your lowercase file
    const bookings = await Booking.find().sort({ createdAt: -1 }).lean();

    const rows = bookings
      .map(
        (b, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${b.name}</td>
          <td>${b.email}</td>
          <td>${new Date(b.checkin).toLocaleDateString("en-GB")}</td>
          <td>${new Date(b.checkout).toLocaleDateString("en-GB")}</td>
          <td>${b.roomType}</td>
          <td>${new Date(b.createdAt).toLocaleString("en-GB")}</td>
        </tr>`
      )
      .join("");

    res.send(`
      <!doctype html>
      <html>
      <head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <title>All Bookings</title>
        <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
      </head>
      <body class="bg-light">
        <nav class="navbar navbar-expand-lg navbar-dark bg-dark">
          <div class="container">
            <a class="navbar-brand" href="/">Hotel Booking</a>
            <div class="collapse navbar-collapse">
              <ul class="navbar-nav ms-auto">
                <li class="nav-item"><a class="nav-link" href="/">Home</a></li>
                <li class="nav-item"><a class="nav-link" href="/rooms">Rooms</a></li>
                <li class="nav-item"><a class="nav-link" href="/booking">Book Now</a></li>
                <li class="nav-item"><a class="nav-link active" href="/admin/bookings">Admin</a></li>
              </ul>
            </div>
          </div>
        </nav>

        <div class="container py-4">
          <h2 class="mb-4">All Bookings</h2>
          <div class="table-responsive">
            <table class="table table-striped table-bordered">
              <thead class="table-dark">
                <tr>
                  <th>#</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Check-in</th>
                  <th>Check-out</th>
                  <th>Room Type</th>
                  <th>Submitted At</th>
                </tr>
              </thead>
              <tbody>
                ${rows || `<tr><td colspan="7" class="text-center">No bookings yet</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </body>
      </html>
    `);
  } catch (err) {
    console.error("Error loading bookings:", err);
    res.status(500).send("<h3>Could not load bookings.</h3>");
  }
});


app.get("/ping", (req, res) => {
  res.send("pong");
});


// Admin: view all contact messages
app.get("/admin/contacts", async (req, res) => {
  try {
    const Contact = require("./models/contact"); // lowercase path
    const messages = await Contact.find().sort({ createdAt: -1 }).lean();

    const rows = messages
      .map(
        (m, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${m.name}</td>
          <td>${m.email}</td>
          <td>${(m.message || "").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</td>
          <td>${new Date(m.createdAt).toLocaleString("en-GB")}</td>
        </tr>`
      )
      .join("");

    res.send(`
      <!doctype html>
      <html>
      <head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <title>All Contact Messages</title>
        <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
      </head>
      <body class="bg-light">
        <nav class="navbar navbar-expand-lg navbar-dark bg-dark">
          <div class="container">
            <a class="navbar-brand" href="/">Hotel Booking</a>
            <div class="collapse navbar-collapse">
              <ul class="navbar-nav ms-auto">
                <li class="nav-item"><a class="nav-link" href="/">Home</a></li>
                <li class="nav-item"><a class="nav-link" href="/rooms">Rooms</a></li>
                <li class="nav-item"><a class="nav-link" href="/booking">Book Now</a></li>
                <li class="nav-item"><a class="nav-link active" href="/admin/contacts">Admin Contacts</a></li>
              </ul>
            </div>
          </div>
        </nav>

        <div class="container py-4">
          <h2 class="mb-4">All Contact Messages</h2>
          <div class="table-responsive">
            <table class="table table-striped table-bordered">
              <thead class="table-dark">
                <tr>
                  <th>#</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Message</th>
                  <th>Submitted At</th>
                </tr>
              </thead>
              <tbody>
                ${rows || `<tr><td colspan="5" class="text-center">No messages yet</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </body>
      </html>
    `);
  } catch (err) {
    console.error("Error loading contacts:", err);
    res.status(500).send("<h3>Could not load contacts.</h3>");
  }
});


// Admin hub page
app.get("/admin", (req, res) => {
  res.send(`
    <!doctype html>
    <html>
    <head>
      <meta charset="utf-8"/>
      <meta name="viewport" content="width=device-width, initial-scale=1"/>
      <title>Admin</title>
      <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
    </head>
    <body class="bg-light">
      <nav class="navbar navbar-expand-lg navbar-dark bg-dark">
        <div class="container">
          <a class="navbar-brand" href="/">Hotel Booking</a>
          <div class="collapse navbar-collapse">
            <ul class="navbar-nav ms-auto">
              <li class="nav-item"><a class="nav-link" href="/">Home</a></li>
              <li class="nav-item"><a class="nav-link" href="/rooms">Rooms</a></li>
              <li class="nav-item"><a class="nav-link" href="/booking">Book Now</a></li>
              <li class="nav-item"><a class="nav-link active" href="/admin">Admin</a></li>
            </ul>
          </div>
        </div>
      </nav>

      <div class="container py-5">
        <h2 class="mb-4">Admin</h2>
        <div class="d-grid gap-3" style="max-width: 320px">
          <a class="btn btn-primary" href="/admin/bookings">View Bookings</a>
          <a class="btn btn-secondary" href="/admin/contacts">View Contacts</a>
        </div>
      </div>
    </body>
    </html>
  `);
});

// 404 Not Found (keep this AFTER all your routes)
app.use((req, res) => {
  res.status(404).send(`
    <!doctype html>
    <html>
    <head>
      <meta charset="utf-8"/>
      <meta name="viewport" content="width=device-width, initial-scale=1"/>
      <title>Page Not Found</title>
      <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
    </head>
    <body class="bg-light">
      <div class="container py-5 text-center">
        <h1 class="display-5">404 — Page Not Found</h1>
        <p class="lead">The page you’re looking for doesn’t exist.</p>
        <a class="btn btn-primary mt-3" href="/">Back to Home</a>
      </div>
    </body>
    </html>
  `);
});



// Central error handler (optional)
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res
    .status(500)
    .send("<h3>Something went wrong on the server.</h3><a href='/'>Back to Home</a>");
});






const PORT = process.env.PORT || 3000; // ✅ use Render’s port when deployed

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
