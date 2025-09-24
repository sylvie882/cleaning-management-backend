const mongoose = require("mongoose");
require("dotenv").config();

const User = require("../models/user.model");
const Service = require("../models/service.model");
const Booking = require("../models/booking.model");
const Payment = require("../models/payment.model");
const Article = require("../models/article.model");

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✅ Connected to MongoDB");

    // Clear existing data (optional, for fresh seed)
    await Promise.all([
      User.deleteMany({}),
      Service.deleteMany({}),
      Booking.deleteMany({}),
      Payment.deleteMany({}),
      Article.deleteMany({})
    ]);

    // 1️⃣ Users
    const admin = await User.create({
      name: "Admin User",
      email: "admin@cleanpro.com",
      password: "password123",
      phone: "+254700000000",
      role: "admin",
    });

    const cleaner = await User.create({
      name: "Jane Cleaner",
      email: "cleaner@cleanpro.com",
      password: "password123",
      phone: "+254711111111",
      role: "cleaner",
    });

    // 2️⃣ Services
    const services = await Service.create([
      {
        name: "Residential Cleaning",
        description: "Basic home cleaning services",
        category: "residential-cleaning",
        basePrice: 2000,
        duration: 120,
        createdBy: admin._id,
      },
      {
        name: "Office Cleaning",
        description: "Professional office cleaning for businesses",
        category: "commercial-cleaning",
        basePrice: 5000,
        duration: 180,
        createdBy: admin._id,
      },
    ]);

    // 3️⃣ Booking
    const booking = await Booking.create({
      client: {
        name: "Client A",
        email: "clienta@example.com",
        phone: "+254722222222",
      },
      serviceType: services[0].name,
      location: {
        address: "123 Main Street",
        city: "Nairobi",
        state: "Nairobi County",
        zipCode: "00100",
      },
      preferredDateTime: new Date(),
      assignedCleaner: cleaner._id,
      assignedBy: admin._id,
      status: "assigned",
    });

    // 4️⃣ Payment
    await Payment.create({
      booking: booking._id,
      amount: 2000,
      currency: "KES",
      paymentMethod: "mpesa",
      status: "completed",
      transactionId: "TXN123456",
      client: {
        name: booking.client.name,
        email: booking.client.email,
        phone: booking.client.phone,
      },
      billingAddress: booking.location,
      breakdown: {
        subtotal: 2000,
        tax: 0,
        discount: 0,
        serviceFee: 0,
        total: 2000,
      },
      paymentDate: new Date(),
      createdBy: admin._id,
    });

    // 5️⃣ Article
    await Article.create({
      title: "5 Tips for Keeping Your Home Clean",
      slug: "5-tips-for-keeping-your-home-clean",
      content: "Here are some effective ways to keep your home tidy and fresh...",
      excerpt: "Discover 5 practical cleaning tips to maintain a spotless home.",
      category: "cleaning-tips",
      author: admin._id,
      status: "published",
      tags: ["home", "cleaning", "tips"],
      metaTitle: "Home Cleaning Tips",
      metaDescription: "Learn 5 practical cleaning tips for maintaining a spotless home.",
    });

    console.log("🌱 Seeding completed successfully!");
    process.exit();
  } catch (err) {
    console.error("❌ Seeding error:", err);
    process.exit(1);
  }
}

seed();
