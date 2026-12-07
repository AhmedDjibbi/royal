import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Room from './models/Room.js';
import Booking from './models/Booking.js';
import Restaurant from './models/Restaurant.js';
import Review from './models/Review.js';
import Reclamation from './models/Reclamation.js';
import Event from './models/Event.js';
import User from './models/User.js';
import bcrypt from 'bcryptjs';

dotenv.config();

const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/royal-thalassa-monastir';

// Room categories published by Royal Thalassa Monastir:
  // Room categories now reflect the 17 official booking engine types; rates per occupancy.
// Prices are the app's dynamic demo rates (the hotel does not publish fixed rates).
const sampleRooms = [
  {
    name: "Single Room with Garden View",
    type: "Room",
    description: "Single room with a garden view, for one guest.",
    price: 120,
    rating: 4.7,
    image: "/images/room_single_garden.jpg",
    maxGuests: 1,
    features: ["Single occupancy", "Garden view"],
    available: true
  },
  {
    name: "Single Room with Sea View",
    type: "Room",
    description: "Single room with a sea view, for one guest.",
    price: 120,
    rating: 4.7,
    image: "/images/room_single_sea.jpg",
    maxGuests: 1,
    features: ["Single occupancy", "Sea view"],
    available: true
  },
  {
    name: "Single Room with Sea and Pool View",
    type: "Room",
    description: "Single room with a sea and pool view, for one guest.",
    price: 120,
    rating: 4.7,
    image: "/images/room_single_sea_pool.jpg",
    maxGuests: 1,
    features: ["Single occupancy", "Sea view", "Pool view"],
    available: true
  },
  {
    name: "Superior Single Room with Garden View",
    type: "Room",
    description: "Superior single room with a garden view, for one guest.",
    price: 150,
    rating: 4.8,
    image: "/images/room_superior_single_garden.jpg",
    maxGuests: 1,
    features: ["Superior single occupancy", "Garden view"],
    available: true
  },
  {
    name: "Superior Single Room with Sea View",
    type: "Room",
    description: "Superior single room with a sea view, for one guest.",
    price: 150,
    rating: 4.8,
    image: "/images/room_superior_single_sea.jpg",
    maxGuests: 1,
    features: ["Superior single occupancy", "Sea view"],
    available: true
  },
  {
    name: "Superior Single Room with Sea and Pool View",
    type: "Room",
    description: "Superior single room with a sea and pool view, for one guest.",
    price: 150,
    rating: 4.8,
    image: "/images/room_superior_single_sea_pool.jpg",
    maxGuests: 1,
    features: ["Superior single occupancy", "Sea view", "Pool view"],
    available: true
  },
  {
    name: "Double Room with Garden View",
    type: "Room",
    description: "Double room with a garden view, for two guests.",
    price: 200,
    rating: 4.8,
    image: "/images/room_double_garden.jpg",
    maxGuests: 2,
    features: ["Double occupancy", "Garden view"],
    available: true
  },
  {
    name: "Double Room with Sea and Pool View",
    type: "Room",
    description: "Double room with a sea and pool view, for two guests.",
    price: 200,
    rating: 4.8,
    image: "/images/room_double_sea_pool.jpg",
    maxGuests: 2,
    features: ["Double occupancy", "Sea view", "Pool view"],
    available: true
  },
  {
    name: "Superior Double Room with Garden View",
    type: "Room",
    description: "Superior double room with a garden view, for two guests.",
    price: 250,
    rating: 4.9,
    image: "/images/room_superior_garden.jpg",
    maxGuests: 2,
    features: ["Superior double occupancy", "Garden view"],
    available: true
  },
  {
    name: "Superior Double Room with Sea and Pool View",
    type: "Room",
    description: "Superior double room with a sea and pool view, for two guests.",
    price: 250,
    rating: 4.9,
    image: "/images/room_superior_sea_pool.jpg",
    maxGuests: 2,
    features: ["Superior double occupancy", "Sea view", "Pool view"],
    available: true
  },
  {
    name: "Superior Double Room with Sea View",
    type: "Room",
    description: "Superior double room with a sea view, for two guests.",
    price: 250,
    rating: 4.9,
    image: "/images/room_superior_sea.jpg",
    maxGuests: 2,
    features: ["Superior double occupancy", "Sea view"],
    available: true
  },
  {
    name: "Prestige Suite with Jacuzzi",
    type: "Suite",
    description: "Prestige suite with a jacuzzi, for two guests. Adult only.",
    price: 900,
    rating: 5.0,
    image: "/images/room_prestige_jacuzzi.jpg",
    maxGuests: 2,
    features: ["Prestige suite", "Jacuzzi", "Adult only"],
    available: true
  },
  {
    name: "Prestige Suite without Jacuzzi",
    type: "Suite",
    description: "Prestige suite without a jacuzzi, for two guests. Adult only.",
    price: 850,
    rating: 5.0,
    image: "/images/room_prestige_nojacuzzi.jpg",
    maxGuests: 2,
    features: ["Prestige suite", "Adult only"],
    available: true
  },
  {
    name: "Double Room with Sea View (LatÃ©rale)",
    type: "Room",
    description: "Double room with a lateral sea view, for two guests.",
    price: 200,
    rating: 4.8,
    image: "/images/room_double_sea_lateral.jpg",
    maxGuests: 2,
    features: ["Double occupancy", "Sea view", "LatÃ©rale view"],
    available: true
  },
  {
    name: "Executive Suite with Sea View",
    type: "Suite",
    description: "Executive suite with a sea view, for two guests.",
    price: 420,
    rating: 5.0,
    image: "/images/room_executive_sea.jpg",
    maxGuests: 2,
    features: ["Executive suite", "Sea view"],
    available: true
  },
  {
    name: "Triple Room with Pool View",
    type: "Room",
    description: "Triple room with a pool view, for three guests.",
    price: 320,
    rating: 4.8,
    image: "/images/room_triple_pool.jpg",
    maxGuests: 3,
    features: ["Triple occupancy", "Pool view"],
    available: true
  },
  {
    name: "Triple Room with Garden View",
    type: "Room",
    description: "Triple room with a garden view, for three guests.",
    price: 320,
    rating: 4.8,
    image: "/images/room_triple_garden.jpg",
    maxGuests: 3,
    features: ["Triple occupancy", "Garden view"],
    available: true
  }
];

const sampleDining = [
  {
    name: "Chief's Market",
    cuisine: "International buffet",
    hours: "Breakfast 07:00â€“10:00 Â· Lunch 12:30â€“14:00 Â· Dinner 18:30â€“21:30",
    description: "The hotel's main restaurant, overlooking the central pool with a covered terrace. A generous rotating buffet serves Tunisian, Japanese and Italian dishes, with homemade bread and pastries, at breakfast, lunch and dinner.",
    image: "/images/restaurant_chiefs_market.jpg",
    tables: [
      {
        id: 101,
        label: "Pool-view table (2 Guest Limit)",
        size: 2,
        bookedSlots: [
          { date: "2027-02-14", time: "19:00", guestName: "Claire Martin", partySize: 2 },
          { date: "2027-02-15", time: "20:00", guestName: "Karim Ben Salah", partySize: 3 }
        ]
      },
      {
        id: 102,
        label: "Covered terrace table (4 Guest Limit)",
        size: 4,
        bookedSlots: [
          { date: "2027-02-14", time: "21:00", guestName: "Elena Rossi", partySize: 3 }
        ]
      },
      { id: 103, label: "Family table (6 Guest Limit)", size: 6, bookedSlots: [] }
    ]
  },
  {
    name: "Mona",
    cuisine: "Mediterranean Ã  la carte & Japanese corner",
    hours: "Lunch 12:30â€“14:30 Â· Dinner 19:00â€“midnight",
    description: "Modern ground-floor restaurant facing the outdoor pool. The Ã  la carte menu runs from Tunisian couscous and gizzard salad to duck breast, with a Japanese corner serving sushi and vermicelli soup. Open for lunch and dinner.",
    image: "/images/restaurant_mona.jpg",
    tables: [
      {
        id: 201,
        label: "Pool-facing table (4 Guest Limit)",
        size: 4,
        bookedSlots: [
          { date: "2027-02-14", time: "20:00", guestName: "Nadia Ben Ali", partySize: 4 }
        ]
      },
      { id: 202, label: "Terrace table (2 Guest Limit)", size: 2, bookedSlots: [] },
      { id: 203, label: "Japanese corner counter (2 Guest Limit)", size: 2, bookedSlots: [] }
    ]
  },
  {
    name: "La Voile",
    cuisine: "Beachfront Mediterranean & seafood",
    hours: "12:30â€“midnight Â· Mayâ€“September",
    description: "The only restaurant in the Monastir region where you dine with your feet in the water. A Mediterranean menu of grilled langoustines, prawn skewers, Tunisian mezze and pizzas, with a sea-facing lounge. Open May to September, from lunch to late evening.",
    image: "/images/restaurant_la_voile.jpg",
    tables: [
      { id: 301, label: "Feet-in-the-water table (2 Guest Limit)", size: 2, bookedSlots: [] },
      { id: 302, label: "Beach terrace table (4 Guest Limit)", size: 4, bookedSlots: [] },
      { id: 303, label: "Sea-facing lounge table (6 Guest Limit)", size: 6, bookedSlots: [] }
    ]
  }
];

const sampleEventsAndActivities = [
  {
    name: "Royal Elyssa Thalasso & Spa",
    type: "Activity",
    category: "Thalassotherapy & Wellness",
    description: "The 16,500 mÂ² Royal Elyssa Thalasso & Spa, linked directly to the hotel: seawater treatments by Thal'Ion, fitness and body shaping at L'Usine, and hair and beauty by Eric Zemmour. The indoor pool is heated from November to the end of March.",
    date: "Daily",
    time: "Indoor pool 10:00 - 18:00",
    price: 75,
    capacity: 20,
    registered: ["Claire Martin"],
    image: "/images/activity_spa.jpg"
  },
  {
    name: "Mini-Club (ages 4â€“10)",
    type: "Activity",
    category: "Family",
    description: "The Mini-Club faces the large lawn running down to the sea, with a grassy play area and professional animators. Age-adapted activities run every day, morning and afternoon.",
    date: "Daily",
    time: "09:30 - 12:30 & 14:00 - 18:00",
    price: 0,
    capacity: 40,
    registered: ["Elena Rossi"],
    image: "/images/activity_miniclub.jpg"
  },
  {
    name: "Sports & animation",
    type: "Activity",
    category: "Sports & animation",
    description: "The animation team leads aquagym in the central pool, water-polo and basket-polo, beach volley on the 300 m private beach, and pÃ©tanque and darts on the grounds. Three tennis courts, table tennis and mini-golf are also available.",
    date: "Daily",
    time: "See the animation board",
    price: 0,
    capacity: 60,
    registered: [],
    image: "/images/activity_beach.jpg"
  },
  {
    name: "Salle AthÃ©na",
    type: "Event",
    category: "Meetings & Events",
    description: "The largest of Royal Thalassa Monastir's five event rooms, opening onto the reception hall. Natural daylight, paper board, Wi-Fi, screen and video projector; five minutes from Monastir airport and two minutes from the beach.",
    date: "Year-round",
    time: "By arrangement",
    price: 0,
    capacity: 400,
    registered: [],
    image: "/images/event_salle_athena.jpg"
  },
  {
    name: "Salle Aphrodite",
    type: "Event",
    category: "Meetings & Events",
    description: "Third-floor meeting room with a Mediterranean view and plenty of natural light, suited to seaside seminars and incentive groups. Paper board, Wi-Fi, screen and video projector.",
    date: "Year-round",
    time: "By arrangement",
    price: 0,
    capacity: 100,
    registered: [],
    image: "/images/event_salle_aphrodite.jpg"
  },
  {
    name: "Salle Adonis",
    type: "Event",
    category: "Meetings & Events",
    description: "A quiet, light-filled room with a sea view for meetings and presentations. Paper board, Wi-Fi, screen and video projector.",
    date: "Year-round",
    time: "By arrangement",
    price: 0,
    capacity: 50,
    registered: [],
    image: "/images/event_salle_adonis.jpg"
  },
  {
    name: "Salle ArÃ¨s",
    type: "Event",
    category: "Meetings & Events",
    description: "Sub-commission room with a sea view, used for board meetings and small seminars with corporate clients. Paper board, Wi-Fi, screen and video projector.",
    date: "Year-round",
    time: "By arrangement",
    price: 0,
    capacity: 30,
    registered: [],
    image: "/images/event_salle_ares.jpg"
  },
  {
    name: "Salle Achille",
    type: "Event",
    category: "Meetings & Events",
    description: "Sub-commission room with a sea view for small incentives, breakout sessions and private meetings. Paper board, Wi-Fi, screen and video projector.",
    date: "Year-round",
    time: "By arrangement",
    price: 0,
    capacity: 20,
    registered: [],
    image: "/images/event_salle_achille.jpg"
  }
];

const sampleReviews = [
  {
    guestName: "Claire Martin",
    rating: 5,
    category: "Service",
    comment: "The Royal Elyssa thalasso centre is extraordinary â€” 16,500 mÂ² of seawater treatments, and the heated indoor pool was perfect in March. The team made every appointment effortless.",
    approved: true
  },
  {
    guestName: "Karim Ben Salah",
    rating: 5,
    category: "Dining",
    comment: "Dinner at La Voile with our feet in the water was the highlight of the week: grilled langoustines, prawn skewers and a long sunset. Chief's Market also had something for everyone at breakfast.",
    approved: true
  },
  {
    guestName: "Elena Rossi",
    rating: 5,
    category: "Rooms",
    comment: "Our Superior Room had a private terrace over the gardens and the 300 m beach was spotless. The Mini-Club kept the children happy every afternoon.",
    approved: true
  }
];

const sampleReclamations = [
  {
    guestName: "Claire Martin",
    roomNumber: "Room 214",
    category: "Maintenance",
    urgency: "Medium",
    description: "The air conditioning in the room is not cooling properly and stays close to room temperature.",
    status: "In Progress",
    response: "Maintenance team dispatched. Cooling unit being checked."
  },
  {
    guestName: "Sarah Jenkins",
    roomNumber: "Room 102",
    category: "Housekeeping",
    urgency: "Low",
    description: "Requested two extra hypoallergenic pillows at check-in but haven't received them yet.",
    status: "Resolved",
    response: "Delivered to Room 102. Guest confirmed receipt."
  },
  {
    guestName: "Karim Mansour",
    roomNumber: "Room 312",
    category: "Rooms",
    urgency: "High",
    description: "The bathroom hairdryer is sparking when switched on.",
    status: "Pending",
    response: ""
  }
];

async function seedDatabase() {
  let retries = 5;
  while (retries > 0) {
    try {
      console.log(`Connecting to MongoDB (attempts left: ${retries}): `, mongoURI);
      await mongoose.connect(mongoURI);
      console.log('Connected successfully!');
      break;
    } catch (err) {
      console.error(`Database connection failed: ${err.message}`);
      retries -= 1;
      if (retries === 0) {
        console.error('Failed to connect to MongoDB after multiple attempts. Exiting.');
        process.exit(1);
      }
      console.log('Waiting 3 seconds before next connection attempt...');
      await new Promise(res => setTimeout(res, 3000));
    }
  }

  try {
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (adminEmail && adminPassword) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
        throw new Error('ADMIN_EMAIL must be a valid email address.');
      }
      if (adminPassword.length < 10 || Buffer.byteLength(adminPassword, 'utf8') > 72 || adminPassword.startsWith('replace-')) {
        throw new Error('Set a unique ADMIN_PASSWORD containing 10 to 72 characters.');
      }
      const existingAdmin = await User.findOne({ email: adminEmail });
      if (!existingAdmin) {
        await User.create({
          name: process.env.ADMIN_NAME || 'Hotel Administrator',
          email: adminEmail,
          passwordHash: await bcrypt.hash(adminPassword, 12),
          role: 'admin'
        });
        console.log(`Administrator account provisioned for ${adminEmail}.`);
      }
    } else {
      console.warn('ADMIN_EMAIL/ADMIN_PASSWORD are not configured; no administrator account was provisioned.');
    }

    const force = process.argv.includes('--force');
    if (!force) {
      const roomCount = await Room.countDocuments({});
      if (roomCount > 0) {
        console.log('ðŸ›ï¸ Database already seeded. Skipping seed execution. Use "npm run seed -- --force" to reset database.');
        return;
      }
    }

    // Clear existing collections
    console.log('Clearing old collections...');
    await Room.deleteMany({});
    await Restaurant.deleteMany({});
    await Event.deleteMany({});
    await Review.deleteMany({});
    await Reclamation.deleteMany({});
    await Booking.deleteMany({});

    // Seed Rooms
    console.log('Seeding luxury rooms...');
    const insertedRooms = await Room.insertMany(sampleRooms);
    console.log(`Seeded ${insertedRooms.length} rooms.`);

    // Seed Bookings
    console.log('Seeding room bookings...');
    const sampleBookings = [
      {
        roomId: insertedRooms[0]._id, // Superior Room
        guestName: "Claire Martin",
        checkIn: new Date("2027-02-10"),
        checkOut: new Date("2027-02-14"),
        guestsCount: 2,
        addons: ["halfboard", "airport"],
        totalAmount: 980
      },
      {
        roomId: insertedRooms[1]._id, // Junior Suite
        guestName: "Elena Rossi",
        checkIn: new Date("2027-03-01"),
        checkOut: new Date("2027-03-04"),
        guestsCount: 2,
        addons: ["spa"],
        totalAmount: 990
      },
      {
        roomId: insertedRooms[3]._id, // VIP Suite Spa
        guestName: "Karim Ben Salah",
        checkIn: new Date("2027-04-12"),
        checkOut: new Date("2027-04-16"),
        guestsCount: 2,
        addons: ["spa", "airport"],
        totalAmount: 2760
      }
    ];
    const insertedBookings = await Booking.insertMany(sampleBookings);
    console.log(`Seeded ${insertedBookings.length} bookings.`);

    // Seed Restaurants
    console.log('Seeding gastronomy restaurants...');
    const insertedRest = await Restaurant.insertMany(sampleDining);
    console.log(`Seeded ${insertedRest.length} restaurants.`);

    // Seed Events/Activities
    console.log('Seeding special events & activities...');
    const insertedEvents = await Event.insertMany(sampleEventsAndActivities);
    console.log(`Seeded ${insertedEvents.length} events/activities.`);

    // Seed Reviews
    console.log('Seeding guest reviews...');
    const insertedReviews = await Review.insertMany(sampleReviews);
    console.log(`Seeded ${insertedReviews.length} reviews.`);

    // Seed Reclamations
    console.log('Seeding complaints database...');
    const insertedRec = await Reclamation.insertMany(sampleReclamations);
    console.log(`Seeded ${insertedRec.length} reclamation tickets.`);

    console.log('--- DATABASE SEEDING COMPLETED SUCCESSFULLY ---');
  } catch (error) {
    console.error('Error seeding the database:', error);
  } finally {
    await mongoose.disconnect();
    console.log('MongoDB connection closed.');
  }
}

seedDatabase();
