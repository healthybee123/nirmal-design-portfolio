require("dotenv").config();
const express = require("express");
const cors = require("cors");
const nodemailer = require("nodemailer");
const mongoose = require("mongoose");
const rateLimit = require("express-rate-limit");
const { body, validationResult } = require("express-validator");

const app = express();
const PORT = process.env.PORT || 5000;

// ──────────────────────────────────────────
// MIDDLEWARE
// ──────────────────────────────────────────
app.use(express.json());
app.use(
  cors({
    origin: process.env.ALLOWED_ORIGIN || "*", // Set to your portfolio domain in production
    methods: ["POST"],
  })
);

// Rate limiter: max 5 requests per 15 minutes per IP (prevents spam)
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: {
    success: false,
    message: "Too many requests. Please try again after 15 minutes.",
  },
});

// ──────────────────────────────────────────
// MONGODB — Contact Message Schema
// ──────────────────────────────────────────
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

const contactSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    project: { type: String, required: true },
    details: { type: String, required: true, trim: true },
    ipAddress: { type: String },
    status: {
      type: String,
      enum: ["new", "read", "replied"],
      default: "new",
    },
  },
  { timestamps: true }
);

const Contact = mongoose.model("Contact", contactSchema);

// ──────────────────────────────────────────
// NODEMAILER — Gmail Transporter
// ──────────────────────────────────────────
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,    // your Gmail address
    pass: process.env.EMAIL_PASS,    // Gmail App Password (NOT your login password)
  },
});

// Verify email transporter on startup
transporter.verify((err) => {
  if (err) {
    console.error("❌ Email transporter error:", err.message);
  } else {
    console.log("✅ Email transporter ready");
  }
});

// ──────────────────────────────────────────
// EMAIL TEMPLATES
// ──────────────────────────────────────────

// Email sent TO YOU (Nirmal) when someone submits
const adminEmailTemplate = ({ name, email, project, details }) => ({
  from: `"Portfolio Contact" <${process.env.EMAIL_USER}>`,
  to: process.env.EMAIL_USER,
  subject: `🎨 New Project Inquiry: ${project} — from ${name}`,
  html: `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; background: #0d1117; color: #fff; border-radius: 12px; overflow: hidden;">
      
      <!-- Header -->
      <div style="background: #00ff7e; padding: 24px 32px;">
        <h1 style="margin: 0; color: #000; font-size: 22px;">📩 New Contact Form Submission</h1>
        <p style="margin: 4px 0 0; color: #000; opacity: 0.7; font-size: 14px;">dsigner.nirmal Portfolio</p>
      </div>

      <!-- Body -->
      <div style="padding: 32px;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 12px 0; border-bottom: 1px solid #222; color: #aaa; width: 120px; font-size: 13px;">NAME</td>
            <td style="padding: 12px 0; border-bottom: 1px solid #222; font-weight: 600; font-size: 15px;">${name}</td>
          </tr>
          <tr>
            <td style="padding: 12px 0; border-bottom: 1px solid #222; color: #aaa; font-size: 13px;">EMAIL</td>
            <td style="padding: 12px 0; border-bottom: 1px solid #222;">
              <a href="mailto:${email}" style="color: #00ff7e; text-decoration: none; font-size: 15px;">${email}</a>
            </td>
          </tr>
          <tr>
            <td style="padding: 12px 0; border-bottom: 1px solid #222; color: #aaa; font-size: 13px;">PROJECT</td>
            <td style="padding: 12px 0; border-bottom: 1px solid #222;">
              <span style="background: rgba(0,255,126,0.15); color: #00ff7e; padding: 3px 10px; border-radius: 20px; font-size: 13px; font-weight: 600;">${project}</span>
            </td>
          </tr>
          <tr>
            <td style="padding: 12px 0; color: #aaa; font-size: 13px; vertical-align: top; padding-top: 16px;">DETAILS</td>
            <td style="padding: 12px 0; padding-top: 16px; font-size: 15px; line-height: 1.6; color: #ddd;">${details.replace(/\n/g, "<br>")}</td>
          </tr>
        </table>

        <div style="margin-top: 32px; text-align: center;">
          <a href="mailto:${email}?subject=Re: Your Thumbnail Project Inquiry"
             style="display: inline-block; background: #00ff7e; color: #000; font-weight: bold; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-size: 15px;">
            ↩ Reply to ${name}
          </a>
        </div>
      </div>

      <div style="padding: 16px 32px; background: #111; text-align: center; font-size: 12px; color: #555;">
        Received via dsigner.nirmal portfolio contact form
      </div>
    </div>
  `,
});

// Auto-reply sent TO THE CLIENT confirming their message
const clientEmailTemplate = ({ name, project }) => ({
  from: `"Nirmal | Thumbnail Designer" <${process.env.EMAIL_USER}>`,
  to: "", // set dynamically below
  subject: `Thanks for reaching out, ${name}! 🎨`,
  html: `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; background: #0d1117; color: #fff; border-radius: 12px; overflow: hidden;">
      
      <!-- Header -->
      <div style="background: #00ff7e; padding: 28px 32px; text-align: center;">
        <h1 style="margin: 0; color: #000; font-size: 24px; font-weight: 800;">dsigner.nirmal</h1>
        <p style="margin: 6px 0 0; color: #000; opacity: 0.7; font-size: 13px;">YouTube Thumbnail Designer</p>
      </div>

      <!-- Body -->
      <div style="padding: 36px 32px;">
        <h2 style="margin: 0 0 16px; font-size: 20px;">Hey ${name}! 👋</h2>
        <p style="color: #ccc; line-height: 1.7; font-size: 15px;">
          Thanks for getting in touch! I've received your inquiry for a
          <strong style="color: #00ff7e;">${project}</strong> and I'll get back to you within
          <strong>24–48 hours</strong>.
        </p>
        <p style="color: #ccc; line-height: 1.7; font-size: 15px;">
          In the meantime, feel free to check out more of my work on Instagram or connect with me on WhatsApp for faster responses.
        </p>

        <!-- Social Links -->
        <div style="display: flex; gap: 12px; margin-top: 28px; flex-wrap: wrap;">
          <a href="https://www.instagram.com/dsigner.nirmal/" 
             style="background: #111; border: 1px solid #333; color: #fff; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: 600;">
            📸 Instagram
          </a>
          <a href="https://wa.me/917701823547"
             style="background: #00ff7e; color: #000; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: 600;">
            💬 WhatsApp Me
          </a>
        </div>
      </div>

      <div style="padding: 16px 32px; background: #111; text-align: center; font-size: 12px; color: #555;">
        © 2026 dsigner.nirmal · All rights reserved
      </div>
    </div>
  `,
});

// ──────────────────────────────────────────
// ROUTES
// ──────────────────────────────────────────

// Health check
app.get("/", (req, res) => {
  res.json({ status: "ok", message: "dsigner.nirmal backend is running 🚀" });
});

// Contact form submission
app.post(
  "/api/contact",
  contactLimiter,
  [
    body("name")
      .trim()
      .notEmpty().withMessage("Name is required")
      .isLength({ max: 100 }).withMessage("Name too long"),
    body("email")
      .trim()
      .isEmail().withMessage("Valid email is required")
      .normalizeEmail(),
    body("project")
      .trim()
      .notEmpty().withMessage("Project type is required"),
    body("details")
      .trim()
      .notEmpty().withMessage("Project details are required")
      .isLength({ min: 10, max: 2000 }).withMessage("Details must be between 10 and 2000 characters"),
  ],
  async (req, res) => {
    // Validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Please fix the errors below.",
        errors: errors.array().map((e) => e.msg),
      });
    }

    const { name, email, project, details } = req.body;
    const ipAddress = req.headers["x-forwarded-for"] || req.socket.remoteAddress;

    try {
      // 1. Save to MongoDB
      const newContact = await Contact.create({
        name,
        email,
        project,
        details,
        ipAddress,
      });
      console.log(`📥 New contact saved: ${newContact._id}`);

      // 2. Send admin notification email
      await transporter.sendMail(adminEmailTemplate({ name, email, project, details }));
      console.log(`📨 Admin email sent for: ${email}`);

      // 3. Send auto-reply to client
      const clientMail = clientEmailTemplate({ name, project });
      clientMail.to = email;
      await transporter.sendMail(clientMail);
      console.log(`📬 Auto-reply sent to: ${email}`);

      return res.status(200).json({
        success: true,
        message: "Message sent! I'll get back to you within 24–48 hours. ✅",
      });
    } catch (err) {
      console.error("❌ Error processing contact form:", err.message);
      return res.status(500).json({
        success: false,
        message: "Something went wrong. Please try WhatsApp or Instagram directly.",
      });
    }
  }
);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

// ──────────────────────────────────────────
// START SERVER
// ──────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
