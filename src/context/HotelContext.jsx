import { createContext, useState, useContext, useEffect, useCallback } from 'react';
import api from '../services/api.js';
import { useUser } from './UserContext.jsx';

const HotelContext = createContext();

// Resilient Offline Local Seed Data in case Node.js MVC Server is not running
const offlineRooms = [
  {
    _id: "off_r1",
    name: "Single Room with Garden View",
    type: "Room",
    description: "Single room with a garden view, for one guest.",
    price: 120,
    rating: 4.7,
    image: "/images/room_single_garden.jpg",
    maxGuests: 1,
    features: ["Single occupancy", "Garden view"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r2",
    name: "Single Room with Sea View",
    type: "Room",
    description: "Single room with a sea view, for one guest.",
    price: 120,
    rating: 4.7,
    image: "/images/room_single_sea.jpg",
    maxGuests: 1,
    features: ["Single occupancy", "Sea view"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r3",
    name: "Single Room with Sea and Pool View",
    type: "Room",
    description: "Single room with a sea and pool view, for one guest.",
    price: 120,
    rating: 4.7,
    image: "/images/room_single_sea_pool.jpg",
    maxGuests: 1,
    features: ["Single occupancy", "Sea view", "Pool view"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r4",
    name: "Superior Single Room with Garden View",
    type: "Room",
    description: "Superior single room with a garden view, for one guest.",
    price: 150,
    rating: 4.8,
    image: "/images/room_superior_single_garden.jpg",
    maxGuests: 1,
    features: ["Superior single occupancy", "Garden view"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r5",
    name: "Superior Single Room with Sea View",
    type: "Room",
    description: "Superior single room with a sea view, for one guest.",
    price: 150,
    rating: 4.8,
    image: "/images/room_superior_single_sea.jpg",
    maxGuests: 1,
    features: ["Superior single occupancy", "Sea view"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r6",
    name: "Superior Single Room with Sea and Pool View",
    type: "Room",
    description: "Superior single room with a sea and pool view, for one guest.",
    price: 150,
    rating: 4.8,
    image: "/images/room_superior_single_sea_pool.jpg",
    maxGuests: 1,
    features: ["Superior single occupancy", "Sea view", "Pool view"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r7",
    name: "Double Room with Garden View",
    type: "Room",
    description: "Double room with a garden view, for two guests.",
    price: 200,
    rating: 4.8,
    image: "/images/room_double_garden.jpg",
    maxGuests: 2,
    features: ["Double occupancy", "Garden view"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r8",
    name: "Double Room with Sea and Pool View",
    type: "Room",
    description: "Double room with a sea and pool view, for two guests.",
    price: 200,
    rating: 4.8,
    image: "/images/room_double_sea_pool.jpg",
    maxGuests: 2,
    features: ["Double occupancy", "Sea view", "Pool view"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r9",
    name: "Superior Double Room with Garden View",
    type: "Room",
    description: "Superior double room with a garden view, for two guests.",
    price: 250,
    rating: 4.9,
    image: "/images/room_superior_garden.jpg",
    maxGuests: 2,
    features: ["Superior double occupancy", "Garden view"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r10",
    name: "Superior Double Room with Sea and Pool View",
    type: "Room",
    description: "Superior double room with a sea and pool view, for two guests.",
    price: 250,
    rating: 4.9,
    image: "/images/room_superior_sea_pool.jpg",
    maxGuests: 2,
    features: ["Superior double occupancy", "Sea view", "Pool view"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r11",
    name: "Superior Double Room with Sea View",
    type: "Room",
    description: "Superior double room with a sea view, for two guests.",
    price: 250,
    rating: 4.9,
    image: "/images/room_superior_sea.jpg",
    maxGuests: 2,
    features: ["Superior double occupancy", "Sea view"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r12",
    name: "Prestige Suite with Jacuzzi",
    type: "Suite",
    description: "Prestige suite with a jacuzzi, for two guests. Adult only.",
    price: 900,
    rating: 5.0,
    image: "/images/room_prestige_jacuzzi.jpg",
    maxGuests: 2,
    features: ["Prestige suite", "Jacuzzi", "Adult only"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r13",
    name: "Prestige Suite without Jacuzzi",
    type: "Suite",
    description: "Prestige suite without a jacuzzi, for two guests. Adult only.",
    price: 850,
    rating: 5.0,
    image: "/images/room_prestige_nojacuzzi.jpg",
    maxGuests: 2,
    features: ["Prestige suite", "Adult only"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r14",
    name: "Double Room with Sea View (Latérale)",
    type: "Room",
    description: "Double room with a lateral sea view, for two guests.",
    price: 200,
    rating: 4.8,
    image: "/images/room_double_sea_lateral.jpg",
    maxGuests: 2,
    features: ["Double occupancy", "Sea view", "Latérale view"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r15",
    name: "Executive Suite with Sea View",
    type: "Suite",
    description: "Executive suite with a sea view, for two guests.",
    price: 420,
    rating: 5.0,
    image: "/images/room_executive_sea.jpg",
    maxGuests: 2,
    features: ["Executive suite", "Sea view"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r16",
    name: "Triple Room with Pool View",
    type: "Room",
    description: "Triple room with a pool view, for three guests.",
    price: 320,
    rating: 4.8,
    image: "/images/room_triple_pool.jpg",
    maxGuests: 3,
    features: ["Triple occupancy", "Pool view"],
    available: true,
    bookings: []
  },
  {
    _id: "off_r17",
    name: "Triple Room with Garden View",
    type: "Room",
    description: "Triple room with a garden view, for three guests.",
    price: 320,
    rating: 4.8,
    image: "/images/room_triple_garden.jpg",
    maxGuests: 3,
    features: ["Triple occupancy", "Garden view"],
    available: true,
    bookings: []
  }
];

const offlineDining = [
  {
    _id: "off_d1",
    name: "Chief's Market",
    cuisine: "International buffet",
    hours: "Breakfast 07:00–10:00 · Lunch 12:30–14:00 · Dinner 18:30–21:30",
    description: "The hotel's main restaurant, overlooking the central pool with a covered terrace, serving Tunisian, Japanese and Italian dishes at breakfast, lunch and dinner.",
    image: "/images/restaurant_chiefs_market.jpg",
    tables: [
      { id: 101, label: "Pool-view table (2 Guest Limit)", size: 2, bookedSlots: [] },
      { id: 102, label: "Covered terrace table (4 Guest Limit)", size: 4, bookedSlots: [] }
    ]
  },
  {
    _id: "off_d2",
    name: "Mona",
    cuisine: "Mediterranean à la carte & Japanese corner",
    hours: "Lunch 12:30–14:30 · Dinner 19:00–midnight",
    description: "Modern ground-floor restaurant facing the outdoor pool, with Tunisian à la carte dishes and a Japanese corner.",
    image: "/images/restaurant_mona.jpg",
    tables: [
      { id: 201, label: "Pool-facing table (4 Guest Limit)", size: 4, bookedSlots: [] }
    ]
  },
  {
    _id: "off_d3",
    name: "La Voile",
    cuisine: "Beachfront Mediterranean & seafood",
    hours: "12:30–midnight · May–September",
    description: "Dining with your feet in the water on the private beach, May to September, with grilled seafood, Tunisian mezze and pizzas.",
    image: "/images/restaurant_la_voile.jpg",
    tables: [
      { id: 301, label: "Feet-in-the-water table (2 Guest Limit)", size: 2, bookedSlots: [] }
    ]
  }
];

const offlineEvents = [
  {
    _id: "off_e1",
    name: "Salle Athéna",
    type: "Event",
    category: "Meetings & Events",
    description: "The largest of the hotel's five event rooms, opening onto the reception hall, with natural daylight and full AV equipment. Up to 400 people.",
    date: "Year-round",
    time: "By arrangement",
    capacity: 400,
    price: 0,
    registered: [],
    image: "/images/event_salle_athena.jpg"
  },
  {
    _id: "off_e2",
    name: "Salle Aphrodite",
    type: "Event",
    category: "Meetings & Events",
    description: "Third-floor meeting room with a Mediterranean view, suited to seaside seminars and incentive groups. Up to 100 people.",
    date: "Year-round",
    time: "By arrangement",
    price: 0,
    capacity: 100,
    registered: [],
    image: "/images/event_salle_aphrodite.jpg"
  },
  {
    _id: "off_e3",
    name: "Salle Adonis",
    type: "Event",
    category: "Meetings & Events",
    description: "Quiet, light-filled room with a sea view for meetings and presentations. Up to 50 people.",
    date: "Year-round",
    time: "By arrangement",
    price: 0,
    capacity: 50,
    registered: [],
    image: "/images/event_salle_adonis.jpg"
  },
  {
    _id: "off_e4",
    name: "Salle Arès",
    type: "Event",
    category: "Meetings & Events",
    description: "Sub-commission room with a sea view for board meetings and small corporate seminars. Up to 30 people.",
    date: "Year-round",
    time: "By arrangement",
    price: 0,
    capacity: 30,
    registered: [],
    image: "/images/event_salle_ares.jpg"
  },
  {
    _id: "off_e5",
    name: "Salle Achille",
    type: "Event",
    category: "Meetings & Events",
    description: "Sub-commission room with a sea view for small incentives and breakouts. Up to 20 people.",
    date: "Year-round",
    time: "By arrangement",
    price: 0,
    capacity: 20,
    registered: [],
    image: "/images/event_salle_achille.jpg"
  }
];

const offlineActivities = [
  {
    _id: "off_a1",
    name: "Royal Elyssa Thalasso & Spa",
    type: "Activity",
    category: "Thalassotherapy & Wellness",
    description: "The 16,500 m² spa linked directly to the hotel: Thal'Ion seawater treatments, L'Usine fitness and Eric Zemmour hair and beauty. Indoor pool heated November–March.",
    date: "Daily",
    time: "Indoor pool 10:00 - 18:00",
    price: 75,
    capacity: 20,
    registered: [],
    image: "/images/activity_spa.jpg"
  },
  {
    _id: "off_a2",
    name: "Mini-Club",
    type: "Activity",
    category: "Family",
    description: "Mini-Club for ages 4–10 on the lawn facing the sea, with professional animators.",
    date: "Daily",
    time: "09:30 - 12:30 & 14:00 - 18:00",
    price: 0,
    capacity: 40,
    registered: [],
    image: "/images/activity_miniclub.jpg"
  },
  {
    _id: "off_a3",
    name: "Sports & animation",
    type: "Activity",
    category: "Sports & animation",
    description: "Animation-team aquagym, water-polo and basket-polo, beach volley on the 300 m private beach, pétanque, darts, three tennis courts, table tennis and mini-golf.",
    date: "Daily",
    time: "See the animation board",
    price: 0,
    capacity: 60,
    registered: [],
    image: "/images/activity_beach.jpg"
  }
];

const offlineReviews = [
  {
    _id: "off_rv1",
    guestName: "Claire Martin",
    rating: 5,
    category: "Service",
    comment: "The Royal Elyssa thalasso centre is extraordinary — 16,500 m² of seawater treatments and a perfect heated indoor pool.",
    date: "2026-11-20"
  }
];

const offlineReclamations = [
  {
    _id: "off_rec1",
    guestName: "Claire Martin",
    roomNumber: "Room 214",
    category: "Maintenance",
    urgency: "Medium",
    description: "The air conditioning in the room is not cooling properly.",
    status: "In Progress",
    date: "2026-11-26",
    response: "Maintenance team dispatched. Cooling unit being checked."
  }
];

export const HotelProvider = ({ children }) => {
  const { user } = useUser();
  const [rooms, setRooms] = useState(offlineRooms);
  const [dining, setDining] = useState(offlineDining);
  const [events, setEvents] = useState(offlineEvents);
  const [activities, setActivities] = useState(offlineActivities);
  const [reviews, setReviews] = useState(offlineReviews);
  const [reclamations, setReclamations] = useState(offlineReclamations);
  
  const [loading, setLoading] = useState(true);
  const [isOfflineMode, setIsOfflineMode] = useState(false);

  // Core Sync Driver: Pulls all database entries from MVC Server
  const loadDatabase = useCallback(async () => {
    try {
      setLoading(true);
      
      // 1. Fetch Rooms catalog
      const roomRes = await api.getRooms();
      setRooms(roomRes.data || []);
      // 2. Fetch Dining layout
      const diningRes = await api.getDining();
      setDining(diningRes.data || []);

      // 3. Fetch Events & activities
      const eventRes = await api.getEvents();
      setEvents((eventRes.data || []).filter(e => e.type === 'Event'));
      setActivities((eventRes.data || []).filter(e => e.type === 'Activity'));

      // 4. Fetch Public Reviews
      const reviewRes = await api.getReviews();
      setReviews(reviewRes.data || []);

      if (user) {
        const recRes = await api.getReclamations();
        setReclamations(recRes.reclamations || []);
      } else {
        setReclamations([]);
      }

      setIsOfflineMode(false);
    } catch {
      console.warn('⚠️  Could not connect to MVC API Server. Defaulting to local offline states.');
      setIsOfflineMode(true);
      
      // Load offline states from localStorage if available, otherwise use seeds
      const localRooms = localStorage.getItem('rtm_off_rooms');
      const localDining = localStorage.getItem('rtm_off_dining');
      const localEvents = localStorage.getItem('rtm_off_events');
      const localAct = localStorage.getItem('rtm_off_activities');
      const localReviews = localStorage.getItem('rtm_off_reviews');
      const localRec = localStorage.getItem('rtm_off_reclamations');

      if (localRooms) setRooms(JSON.parse(localRooms));
      if (localDining) setDining(JSON.parse(localDining));
      if (localEvents) setEvents(JSON.parse(localEvents));
      if (localAct) setActivities(JSON.parse(localAct));
      if (localReviews) setReviews(JSON.parse(localReviews));
      if (localRec) setReclamations(JSON.parse(localRec));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    Promise.resolve().then(loadDatabase);
  }, [loadDatabase]);

  // Update offline localStorage whenever states change in offline mode
  useEffect(() => {
    if (isOfflineMode) {
      localStorage.setItem('rtm_off_rooms', JSON.stringify(rooms));
      localStorage.setItem('rtm_off_dining', JSON.stringify(dining));
      localStorage.setItem('rtm_off_events', JSON.stringify(events));
      localStorage.setItem('rtm_off_activities', JSON.stringify(activities));
      localStorage.setItem('rtm_off_reviews', JSON.stringify(reviews));
      localStorage.setItem('rtm_off_reclamations', JSON.stringify(reclamations));
    }
  }, [rooms, dining, events, activities, reviews, reclamations, isOfflineMode]);


  /* MUTATING ACTIONS */

  // Book a luxury Room stay
  const bookRoom = async (roomId, checkIn, checkOut, guestName, guestsCount, totalAmount, addons = []) => {
    if (isOfflineMode) {
      const newB = { id: Date.now(), guestName, checkIn, checkOut, guestsCount: parseInt(guestsCount), totalAmount, addons };
      setRooms(prev => prev.map(r => (r._id || r.id) === roomId ? { ...r, bookings: [...(r.bookings || []), newB] } : r));
      return { message: 'Booking logged', booking: newB };
    }
    
    const res = await api.createBooking({ roomId, checkIn, checkOut, guestsCount, totalAmount, addons });
    await loadDatabase();
    return res;
  };

  // Reserve a dining table
  const bookTable = async (restaurantId, tableId, date, time, guestName, partySize) => {
    if (isOfflineMode) {
      setDining(prev => prev.map(rest => {
        if (rest._id === restaurantId) {
          return {
            ...rest,
            tables: rest.tables.map(table => {
              if (table.id === tableId) {
                return {
                  ...table,
                  bookedSlots: [...table.bookedSlots, { date, time, guestName, partySize }]
                };
              }
              return table;
            })
          };
        }
        return rest;
      }));
      return { message: 'Table reserved' };
    }

    const res = await api.reserveTable({ restaurantId, tableId, date, time, partySize });
    await loadDatabase();
    return res;
  };

  // Register for resort activities
  const registerForActivity = async (activityId, guestName) => {
    if (isOfflineMode) {
      setActivities(prev => prev.map(a => {
        if (a._id === activityId) {
          return a.registered.includes(guestName) ? a : { ...a, registered: [...a.registered, guestName] };
        }
        return a;
      }));
      return { message: 'Activity registered' };
    }

    const res = await api.registerForEvent(activityId);
    await loadDatabase();
    return res;
  };

  // Register for Special Event
  const registerForEvent = async (eventId, guestName) => {
    if (isOfflineMode) {
      setEvents(prev => prev.map(e => {
        if (e._id === eventId) {
          return e.registered.includes(guestName) ? e : { ...e, registered: [...e.registered, guestName] };
        }
        return e;
      }));
      return { message: 'Event registered' };
    }

    const res = await api.registerForEvent(eventId);
    await loadDatabase();
    return res;
  };

  // Add Public review
  const addReview = async (guestName, rating, category, comment) => {
    if (isOfflineMode) {
      const newR = { _id: Date.now().toString(), guestName, rating, category, comment, date: new Date().toISOString().split('T')[0] };
      setReviews(prev => [newR, ...prev]);
      return { message: 'Review added' };
    }

    const res = await api.addReview({ rating, category, comment });
    await loadDatabase();
    return res;
  };

  // Lodge complaint reclamation
  const addReclamation = async (guestName, roomNumber, category, urgency, description) => {
    if (isOfflineMode) {
      const newT = { _id: Date.now().toString(), guestName, roomNumber, category, urgency, description, status: 'Pending', date: new Date().toISOString().split('T')[0], response: '' };
      setReclamations(prev => [newT, ...prev]);
      return { message: 'Ticket logged' };
    }

    const res = await api.addReclamation({ roomNumber, category, urgency, description });
    await loadDatabase();
    return res;
  };


  /* ADMIN LEVEL WORKFLOWS */

  // Toggle Room Service Status
  const toggleRoomAvailability = async (roomId) => {
    if (isOfflineMode) {
      setRooms(prev => prev.map(r => r._id === roomId ? { ...r, available: !r.available } : r));
      return;
    }
    await api.toggleRoomAvailability(roomId);
    await loadDatabase();
  };

  // Modify Room rate dynamically
  const updateRoomPrice = async (roomId, newPrice) => {
    if (isOfflineMode) {
      setRooms(prev => prev.map(r => r._id === roomId ? { ...r, price: parseFloat(newPrice) } : r));
      return;
    }
    await api.updateRoomPrice(roomId, newPrice);
    await loadDatabase();
  };

  // Resolve complaint ticket with admin note
  const resolveReclamation = async (reclamationId, adminResponse) => {
    if (isOfflineMode) {
      setReclamations(prev => prev.map(t => t._id === reclamationId ? { ...t, status: 'Resolved', response: adminResponse } : t));
      return;
    }
    await api.resolveReclamation(reclamationId, 'Resolved', adminResponse);
    await loadDatabase();
  };

  // Adjust Complaint ticket states
  const updateReclamationStatus = async (reclamationId, nextStatus) => {
    if (isOfflineMode) {
      setReclamations(prev => prev.map(t => t._id === reclamationId ? { ...t, status: nextStatus } : t));
      return;
    }
    await api.resolveReclamation(reclamationId, nextStatus, undefined);
    await loadDatabase();
  };

  // Schedule brand new luxury events
  const addNewEvent = async (eventData) => {
    if (isOfflineMode) {
      const newE = { _id: Date.now().toString(), registered: [], ...eventData };
      if (eventData.type === 'Event') {
        setEvents(prev => [newE, ...prev]);
      } else {
        setActivities(prev => [newE, ...prev]);
      }
      return;
    }
    await api.createEvent(eventData);
    await loadDatabase();
  };


  /* BUSINESS PERFORMANCE METRICS */
  const getStats = () => {
    const totalBookings = rooms.reduce((acc, room) => acc + (room.bookings ? room.bookings.filter((booking) => booking.status !== 'Cancelled').length : 0), 0);
    const activeRoomsBooked = rooms.filter(room => room.bookings && room.bookings.some((booking) => booking.status !== 'Cancelled')).length;
    const roomOccupancyRate = rooms.length > 0 ? Math.round((activeRoomsBooked / rooms.length) * 100) : 0;

    const totalRestaurantBookings = dining.reduce((acc, rest) => {
      return acc + rest.tables.reduce((tAcc, t) => tAcc + (t.bookedSlots ? t.bookedSlots.length : 0), 0);
    }, 0);

    const avgReviewScore = reviews.length > 0
      ? (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1)
      : 5.0;

    const totalRevenue = rooms.reduce((acc, room) => {
      return acc + (room.bookings ? room.bookings.filter((booking) => booking.status !== 'Cancelled').reduce((bAcc, b) => bAcc + Number(b.totalAmount ?? b.total ?? 0), 0) : 0);
    }, 0);

    const pendingTickets = reclamations.filter(t => t.status === 'Pending').length;
    const activeComplaintsCount = reclamations.filter(t => t.status !== 'Resolved').length;

    return {
      totalBookings,
      roomOccupancyRate,
      totalRestaurantBookings,
      avgReviewScore,
      totalRevenue,
      pendingTickets,
      activeComplaintsCount
    };
  };

  return (
    <HotelContext.Provider value={{
      rooms,
      dining,
      events,
      activities,
      reviews,
      reclamations,
      loading,
      isOfflineMode,
      bookRoom,
      bookTable,
      registerForActivity,
      registerForEvent,
      addReview,
      addReclamation,
      toggleRoomAvailability,
      updateRoomPrice,
      resolveReclamation,
      updateReclamationStatus,
      addNewEvent,
      stats: getStats(),
      refresh: loadDatabase
    }}>
      {children}
    </HotelContext.Provider>
  );
};

export const useHotel = () => {
  const context = useContext(HotelContext);
  if (!context) {
    throw new Error('useHotel must be used within a HotelProvider');
  }
  return context;
};
