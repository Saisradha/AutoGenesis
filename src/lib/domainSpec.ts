/**
 * AutoGenesis Domain Understanding & Application Specification Engine
 *
 * Converts raw user prompts into deep domain-aware specifications containing:
 * - Domain classification & intent mapping
 * - Entity models and realistic domain seed data
 * - Target audience and value proposition
 * - Core features, interactive flows, and view components
 * - Design tokens tailored to the industry
 */

export interface DomainEntity {
  id: string;
  name: string;
  category: string;
  subtitle?: string;
  price?: string | number;
  specs?: Record<string, string | number>;
  description: string;
  badge?: string;
  image?: string;
  tags?: string[];
  metrics?: Record<string, string>;
}

export interface DomainSpecification {
  domain: string;
  categoryName: string;
  appName: string;
  title: string;
  tagline: string;
  targetAudience: string;
  entityName: string;
  entityPlural: string;
  features: string[];
  filterCategories: string[];
  palette: {
    primary: string;
    secondary: string;
    background: string;
    cardBg: string;
    text: string;
    accent: string;
  };
  heroSection: {
    badge: string;
    headline: string;
    subtitle: string;
    ctaText: string;
    ctaSecondaryText?: string;
    imageKeyword: string;
  };
  entities: DomainEntity[];
  quickActions: Array<{
    id: string;
    label: string;
    icon: string;
    actionType: "modal" | "filter" | "navigate" | "interactive";
  }>;
}

/**
 * Analyzes the user's prompt and derives a structured, domain-tailored specification.
 * Never degrades to generic "Module Alpha" / "Interactive Control Center".
 */
export function analyzePromptDomain(rawPrompt: string): DomainSpecification {
  const p = (rawPrompt || "").toLowerCase();

  // 1. Automotive & Car Showcase (match words, not substrings like 'cart')
  const isAutomotive = /\b(car|cars|automobile|automobiles|automotive|vehicle|vehicles|dealership|motor|supercar|supercars|garage)\b/i.test(p) || p.includes("auto showcase");
  if (isAutomotive) {
    return {
      domain: "automotive",
      categoryName: "Automotive & Vehicle Showcase",
      appName: "Apex-Motors-Showcase",
      title: "Apex Motors | Elite Vehicle Showcase & Specifications",
      tagline: "Explore premier high-performance vehicles, precision engineering, and comprehensive specifications.",
      targetAudience: "Automotive enthusiasts, prospective buyers, and luxury vehicle collectors",
      entityName: "Vehicle",
      entityPlural: "Vehicles",
      features: ["gallery", "specifications", "filtering", "search", "detail_modal", "comparison", "test_drive_booking"],
      filterCategories: ["All Vehicles", "Hypercars", "Luxury Sedans", "Electric & Hybrid", "Track Specials"],
      palette: {
        primary: "#e11d48", // Crimson performance
        secondary: "#fbbf24", // Amber accent
        background: "#09090b", // Deep onyx
        cardBg: "rgba(24, 24, 27, 0.85)",
        text: "#fafafa",
        accent: "#f43f5e",
      },
      heroSection: {
        badge: "2026 Collection Unveiled",
        headline: "Pure Performance. Unrivaled Precision.",
        subtitle: "Immerse yourself in our curated fleet of elite vehicles. Compare horsepower, aerodynamics, and powertrain benchmarks in real-time.",
        ctaText: "Explore Vehicle Fleet",
        ctaSecondaryText: "Schedule Private Viewing",
        imageKeyword: "luxury-supercar",
      },
      entities: [
        {
          id: "veh-01",
          name: "Apex GT-V12 Stradale",
          category: "Hypercars",
          subtitle: "6.5L Naturally Aspirated V12",
          price: "$485,000",
          badge: "Featured Flagship",
          description: "Ultra-lightweight carbon monocoque, active aerodynamic diffusers, and an exhilarating 9,500 RPM redline.",
          specs: {
            "0-60 mph": "2.7s",
            "Top Speed": "218 mph",
            "Power": "830 HP",
            "Transmission": "8-Speed Dual-Clutch",
            "Drivetrain": "All-Wheel Drive",
          },
          tags: ["V12", "Track-Ready", "AWD", "Carbon Fiber"],
        },
        {
          id: "veh-02",
          name: "Vanguard E-Tron GT",
          category: "Electric & Hybrid",
          subtitle: "Tri-Motor All-Electric Powertrain",
          price: "$142,000",
          badge: "100% Electric",
          description: "Instant torque delivery, 800V ultra-fast architecture, and predictive air suspension for supreme luxury.",
          specs: {
            "0-60 mph": "2.9s",
            "Range": "385 Miles",
            "Power": "760 HP",
            "Charge Time": "10-80% in 18m",
            "Drivetrain": "Torque-Vectoring AWD",
          },
          tags: ["EV", "Zero Emission", "Fast Charge", "Luxury"],
        },
        {
          id: "veh-03",
          name: "Monaco Executive Limousine",
          category: "Luxury Sedans",
          subtitle: "Twin-Turbocharged 4.0L V8 Mild-Hybrid",
          price: "$189,000",
          badge: "Executive Class",
          description: "First-class executive seating with thermodynamic massage, electrochromic panoramic roof, and acoustic isolation.",
          specs: {
            "0-60 mph": "3.8s",
            "Top Speed": "175 mph",
            "Power": "550 HP",
            "Wheelbase": "Extended Luxury",
            "Interior": "Hand-stitched Nappa",
          },
          tags: ["V8", "Chauffeur", "Executive", "Quiet Cabin"],
        },
        {
          id: "veh-04",
          name: "Corsica ClubSport RS",
          category: "Track Specials",
          subtitle: "4.0L High-Revving Flat-6",
          price: "$235,000",
          badge: "Track Edition",
          description: "Stripped-back motorsport focus, titanium roll cage, swan-neck rear wing generating 860kg of downforce.",
          specs: {
            "0-60 mph": "3.0s",
            "Top Speed": "198 mph",
            "Power": "525 HP",
            "Curb Weight": "1,430 kg",
            "Brakes": "Carbon Ceramic",
          },
          tags: ["Track Only", "Aero", "Manual/PDK", "Lightweight"],
        },
      ],
      quickActions: [
        { id: "test-drive", label: "Book Test Drive", icon: "steering-wheel", actionType: "modal" },
        { id: "spec-compare", label: "Compare Specs", icon: "sliders", actionType: "interactive" },
        { id: "gallery-view", label: "High-Res Gallery", icon: "camera", actionType: "filter" },
      ],
    };
  }

  // 2. Bookstore & Literature (avoid verb 'book' like 'book tickets' or 'book a table')
  const isBookstore = /\b(bookstore|reading|novel|novels|library|literature|fiction)\b/i.test(p) || (/\bbooks?\b/i.test(p) && !p.includes("ticket") && !p.includes("table") && !p.includes("seat") && !p.includes("screening"));
  if (isBookstore) {
    return {
      domain: "bookstore",
      categoryName: "Online Bookstore & Literary Catalog",
      appName: "PageCraft-Books",
      title: "PageCraft Bookstore | Curated Reads & Literary Finds",
      tagline: "Discover award-winning literature, rare editions, and insightful reads delivered to your doorstep.",
      targetAudience: "Avid book readers, scholars, and fiction lovers",
      entityName: "Book",
      entityPlural: "Books",
      features: ["search", "categories", "cart", "reading_preview", "wishlist", "reviews"],
      filterCategories: ["All Books", "Fiction", "Science & Tech", "Philosophy", "Biography"],
      palette: {
        primary: "#d97706",
        secondary: "#0284c7",
        background: "#0c0a09",
        cardBg: "rgba(28, 25, 23, 0.85)",
        text: "#fafaf9",
        accent: "#f59e0b",
      },
      heroSection: {
        badge: "New York Times Bestsellers",
        headline: "Immerse Yourself in Stories That Matter.",
        subtitle: "Explore thousands of handpicked titles across fiction, science, and history. Read digital samples instantly.",
        ctaText: "Browse Collection",
        ctaSecondaryText: "Join Book Club",
        imageKeyword: "library-books",
      },
      entities: [
        {
          id: "bk-01",
          name: "The Architects of Thought",
          category: "Philosophy",
          subtitle: "By Marcus Vance",
          price: "$24.99",
          badge: "Editor's Pick",
          description: "An inquiry into how philosophical frameworks shaped technological civilization over 2,500 years.",
          specs: { "Pages": "412", "Format": "Hardcover", "Language": "English", "Rating": "4.9 / 5.0" },
          tags: ["Philosophy", "History", "Hardcover"],
        },
        {
          id: "bk-02",
          name: "Autonomous Horizons",
          category: "Science & Tech",
          subtitle: "By Dr. Elena Rostova",
          price: "$29.50",
          badge: "Bestseller",
          description: "The complete guide to neural cognitive architectures, agentic programming, and synthetic reasoning.",
          specs: { "Pages": "528", "Format": "Paperback & E-Book", "Language": "English", "Rating": "4.8 / 5.0" },
          tags: ["AI", "Technology", "Future"],
        },
        {
          id: "bk-03",
          name: "The Midnight Cartographer",
          category: "Fiction",
          subtitle: "By Julian Thorne",
          price: "$18.99",
          badge: "Award Winner",
          description: "A breathtaking fantasy novel navigating uncharted constellations and forgotten subterranean realms.",
          specs: { "Pages": "384", "Format": "Hardcover", "Language": "English", "Rating": "4.95 / 5.0" },
          tags: ["Fantasy", "Adventure", "Fiction"],
        },
      ],
      quickActions: [
        { id: "cart-view", label: "View Cart", icon: "shopping-bag", actionType: "modal" },
        { id: "sample-read", label: "Read Preview", icon: "book-open", actionType: "interactive" },
      ],
    };
  }

  // 3. Restaurant & Dining
  if (p.includes("restaurant") || p.includes("dining") || p.includes("food") || p.includes("menu") || p.includes("cafe") || p.includes("bistro") || p.includes("cuisine") || p.includes("reservation")) {
    return {
      domain: "restaurant",
      categoryName: "Culinary & Fine Dining Experience",
      appName: "Lumiere-Bistro",
      title: "Lumière Modern Bistro | Artisanal Dining & Table Reservations",
      tagline: "Farm-to-table seasonal gastronomy, sommelier-selected wines, and warm ambiance.",
      targetAudience: "Food enthusiasts, diners celebrating occasions, and culinary adventurers",
      entityName: "Dish",
      entityPlural: "Dishes",
      features: ["menu", "reservation", "dietary_filter", "order_online", "wine_pairings"],
      filterCategories: ["All Menu", "Starters", "Main Courses", "Artisanal Desserts", "Signature Cocktails"],
      palette: {
        primary: "#ea580c",
        secondary: "#10b981",
        background: "#0c0a09",
        cardBg: "rgba(28, 25, 23, 0.9)",
        text: "#fafaf9",
        accent: "#f97316",
      },
      heroSection: {
        badge: "Michelin Guide Recommended 2026",
        headline: "Culinary Artistry Meets Seasonal Perfection.",
        subtitle: "Handcrafted recipes celebrating local organic harvest, cooked over open wood flame.",
        ctaText: "Reserve a Table",
        ctaSecondaryText: "Explore Dinner Menu",
        imageKeyword: "gourmet-plating",
      },
      entities: [
        {
          id: "dish-01",
          name: "Pan-Seared Hokkaido Scallops",
          category: "Starters",
          subtitle: "Cauliflower silk, crispy prosciutto, brown butter emulsion",
          price: "$28.00",
          badge: "Chef's Signature",
          description: "Fresh diver scallops caramelized to golden perfection with micro-herbs and citrus zest.",
          specs: { "Calories": "340 kcal", "Pairing": "Chablis 2022", "Dietary": "Gluten-Free" },
          tags: ["Seafood", "GF", "Appetizer"],
        },
        {
          id: "dish-02",
          name: "Dry-Aged Wagyu Ribeye (A5)",
          category: "Main Courses",
          subtitle: "Charred shallots, bone marrow reduction, black truffle jus",
          price: "$78.00",
          badge: "Prime Cut",
          description: "45-day dry aged Japanese Wagyu cooked over binchotan charcoal for unmatched tenderness.",
          specs: { "Portion": "250g", "Pairing": "Barolo 2018", "Origin": "Kagoshima Prefecture" },
          tags: ["Steak", "Wagyu", "Dinner"],
        },
        {
          id: "dish-03",
          name: "Smoked Dark Chocolate Fondant",
          category: "Artisanal Desserts",
          subtitle: "Single-origin 72% Valrhona, salted caramel gelato",
          price: "$16.00",
          badge: "House Classic",
          description: "Warm molten center infused with applewood smoke, contrasted with crunchy praline crumble.",
          specs: { "Cacao": "72%", "Allergens": "Dairy, Eggs", "Vegetarian": "Yes" },
          tags: ["Chocolate", "Dessert", "Sweet"],
        },
      ],
      quickActions: [
        { id: "book-table", label: "Reserve Table", icon: "calendar", actionType: "modal" },
        { id: "view-wine", label: "Wine Pairing", icon: "wine", actionType: "interactive" },
      ],
    };
  }

  // 4. Real Estate & Property
  if (p.includes("real estate") || p.includes("property") || p.includes("properties") || p.includes("homes") || p.includes("realtor") || p.includes("apartment") || p.includes("villa") || p.includes("condo")) {
    return {
      domain: "real_estate",
      categoryName: "Modern Real Estate & Architectural Showcase",
      appName: "Haven-Estates",
      title: "Haven Estates | Luxury Architectural Properties & Estates",
      tagline: "Discover architectural residences, penthouses, and private coastal villas.",
      targetAudience: "Home buyers, real estate investors, and architecture enthusiasts",
      entityName: "Property",
      entityPlural: "Properties",
      features: ["filter", "compare", "tour_booking", "mortgage_calc", "floor_plans"],
      filterCategories: ["All Properties", "Modern Penthouses", "Coastal Villas", "Suburban Mansions", "Urban Lofts"],
      palette: {
        primary: "#0d9488",
        secondary: "#f59e0b",
        background: "#081014",
        cardBg: "rgba(13, 26, 33, 0.85)",
        text: "#f0fdfa",
        accent: "#14b8a6",
      },
      heroSection: {
        badge: "Exclusive Architectural Listings",
        headline: "Find Your Extraordinary Sanctuary.",
        subtitle: "Handpicked properties crafted by renowned architects with panoramic views and bespoke amenities.",
        ctaText: "Browse Properties",
        ctaSecondaryText: "Schedule Virtual Tour",
        imageKeyword: "luxury-villa",
      },
      entities: [
        {
          id: "prop-01",
          name: "The Glass Horizon Villa",
          category: "Coastal Villas",
          subtitle: "Malibu, California",
          price: "$6,750,000",
          badge: "Oceanfront",
          description: "Cantilevered infinity pool, floor-to-ceiling motorized glass walls, private beach descent.",
          specs: { "Beds": "5 Beds", "Baths": "6 Baths", "Area": "6,400 sqft", "Lot": "0.85 Acres" },
          tags: ["Oceanfront", "Pool", "Smart Home", "Wine Cellar"],
        },
        {
          id: "prop-02",
          name: "Apex Sky Penthouse",
          category: "Modern Penthouses",
          subtitle: "Tribeca, New York",
          price: "$9,200,000",
          badge: "Panoramic View",
          description: "Duplex penthouse with 360-degree skyline views, private rooftop terrace, direct keyed elevator.",
          specs: { "Beds": "4 Beds", "Baths": "4.5 Baths", "Area": "5,100 sqft", "Terrace": "1,200 sqft" },
          tags: ["Skyline", "Terrace", "Doorman", "Private Lift"],
        },
      ],
      quickActions: [
        { id: "schedule-tour", label: "Schedule Tour", icon: "calendar", actionType: "modal" },
        { id: "calc-mortgage", label: "Mortgage Tool", icon: "calculator", actionType: "interactive" },
      ],
    };
  }

  // 5. Personal Portfolio & Resume (exclude financial/crypto investment portfolios)
  const isCryptoOrFinance = /\b(crypto|defi|finance|wallet|trading|stock|tokens?|bitcoin|ethereum)\b/i.test(p);
  if (!isCryptoOrFinance && (p.includes("portfolio") || p.includes("resume") || p.includes("cv") || p.includes("personal website") || p.includes("showcase my work") || p.includes("developer portfolio") || p.includes("designer portfolio"))) {
    return {
      domain: "portfolio",
      categoryName: "Professional Portfolio & Work Showcase",
      appName: "Alex-Rivera-Portfolio",
      title: "Alex Rivera | Principal Full-Stack Engineer & Product Designer",
      tagline: "Engineering resilient systems and crafting pixel-perfect interactive digital experiences.",
      targetAudience: "Engineering leaders, design directors, founders, and recruiters",
      entityName: "Project",
      entityPlural: "Projects",
      features: ["projects", "skills", "experience", "contact", "interactive_demos"],
      filterCategories: ["All Works", "Full-Stack Web", "AI Systems", "Open Source", "Mobile & UI"],
      palette: {
        primary: "#6366f1",
        secondary: "#ec4899",
        background: "#030712",
        cardBg: "rgba(17, 24, 39, 0.8)",
        text: "#f9fafb",
        accent: "#818cf8",
      },
      heroSection: {
        badge: "Available for Senior Roles & Consulting",
        headline: "Turning Complex Ideas Into Elegant Software.",
        subtitle: "10+ years shipping distributed web applications, developer tooling, and autonomous AI systems.",
        ctaText: "View Featured Work",
        ctaSecondaryText: "Get in Touch",
        imageKeyword: "software-engineer",
      },
      entities: [
        {
          id: "proj-01",
          name: "AutoGenesis AI IDE",
          category: "AI Systems",
          subtitle: "Autonomous Full-Stack Code Synthesis",
          price: "Open Source",
          badge: "Featured",
          description: "In-browser workspace enabling multi-model code generation, live preview sandbox, and real-time AST transformations.",
          specs: { "Tech": "Next.js 15, TypeScript, WebAssembly", "Stars": "4.8k Stars", "Users": "25k+ Active" },
          tags: ["Next.js", "AI", "TypeScript", "Monaco"],
        },
        {
          id: "proj-02",
          name: "Hyperion Distributed Cache",
          category: "Full-Stack Web",
          subtitle: "Sub-millisecond In-Memory Store",
          price: "Production",
          badge: "High Performance",
          description: "Lock-free concurrent hash index achieving 1.2M queries/sec with zero garbage collection overhead.",
          specs: { "Tech": "Rust, Tokio, gRPC", "Throughput": "1.2M QPS", "Latency": "0.18ms p99" },
          tags: ["Rust", "Distributed Systems", "Performance"],
        },
      ],
      quickActions: [
        { id: "send-message", label: "Contact Me", icon: "mail", actionType: "modal" },
        { id: "download-resume", label: "Download CV", icon: "file-text", actionType: "interactive" },
      ],
    };
  }

  // 6. Task Management & Productivity
  if (p.includes("task") || p.includes("todo") || p.includes("kanban") || p.includes("project management") || p.includes("deadline") || p.includes("agile") || p.includes("sprint")) {
    return {
      domain: "task_management",
      categoryName: "Sprint & Project Task Management",
      appName: "SprintFlow-Workspace",
      title: "SprintFlow | Intelligent Project & Task Management",
      tagline: "Track milestones, prioritize backlogs, and meet critical deadlines with zero friction.",
      targetAudience: "Engineering teams, product managers, and agile squads",
      entityName: "Task",
      entityPlural: "Tasks",
      features: ["deadlines", "kanban", "priority_filter", "assignees", "time_tracking"],
      filterCategories: ["All Tasks", "In Progress", "Code Review", "Blocked", "Completed"],
      palette: {
        primary: "#8b5cf6",
        secondary: "#10b981",
        background: "#09090b",
        cardBg: "rgba(24, 24, 27, 0.85)",
        text: "#fafafa",
        accent: "#a855f7",
      },
      heroSection: {
        badge: "Sprint 42 Active",
        headline: "Deliver High-Impact Features on Time.",
        subtitle: "Intelligent boards with automated burndown analytics, dependency graphs, and instant triage.",
        ctaText: "Create New Task",
        ctaSecondaryText: "View Sprint Burndown",
        imageKeyword: "kanban-productivity",
      },
      entities: [
        {
          id: "task-01",
          name: "Implement Domain-Aware Code Generation Engine",
          category: "In Progress",
          subtitle: "Assigned to Lead Architect",
          badge: "High Priority",
          description: "Extract structured domain models and replace generic fallbacks with rich context synthesis.",
          specs: { "Priority": "Critical", "Due": "Today", "Estimate": "4h", "Assignee": "Sai Sradha" },
          tags: ["Architecture", "AI Engine", "Q1"],
        },
        {
          id: "task-02",
          name: "Add Cross-Conversation Context Isolation Checks",
          category: "Code Review",
          subtitle: "Assigned to Security QA",
          badge: "Review",
          description: "Prevent chat context leaks and verify active project files are always the authoritative source.",
          specs: { "Priority": "High", "Due": "Tomorrow", "Estimate": "3h", "Assignee": "Devin Team" },
          tags: ["Security", "Testing", "Isolation"],
        },
      ],
      quickActions: [
        { id: "new-task", label: "Add Task", icon: "plus", actionType: "modal" },
        { id: "filter-prio", label: "Filter Critical", icon: "alert-circle", actionType: "filter" },
      ],
    };
  }

  // 7. General Dynamic Fallback (Extract keywords cleanly and build coherent domain model)
  const words = p
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !["the", "and", "for", "with", "app", "web", "page", "create", "build", "generate", "make", "want", "please", "should"].includes(w));

  const subject = words.slice(0, 2).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ") || "Interactive Studio";
  const slug = subject.replace(/\s+/g, "-");

  return {
    domain: "custom_domain",
    categoryName: `${subject} Hub`,
    appName: `${slug}-App`,
    title: `${subject} | Official Interactive Web Platform`,
    tagline: `Modern, responsive web application purpose-built for ${rawPrompt}.`,
    targetAudience: `Users seeking a dedicated ${subject.toLowerCase()} experience`,
    entityName: "Item",
    entityPlural: "Items",
    features: ["search", "filtering", "detail_modal", "interactive_actions", "responsive_grid"],
    filterCategories: ["All", "Featured", "Trending", "Recent"],
    palette: {
      primary: "#3b82f6",
      secondary: "#10b981",
      background: "#090d16",
      cardBg: "rgba(15, 23, 42, 0.8)",
      text: "#f8fafc",
      accent: "#60a5fa",
    },
    heroSection: {
      badge: "Dynamic Application",
      headline: `Welcome to ${subject}`,
      subtitle: `Explore, discover, and interact with curated ${subject.toLowerCase()} resources tailored to your exact prompt.`,
      ctaText: "Get Started",
      ctaSecondaryText: "Learn More",
      imageKeyword: subject.toLowerCase(),
    },
    entities: [
      {
        id: "item-01",
        name: `${subject} Premier Selection`,
        category: "Featured",
        subtitle: `Core ${subject.toLowerCase()} capability`,
        badge: "Featured",
        description: `Dedicated functional component providing rich interaction for: "${rawPrompt}".`,
        specs: { "Status": "Active", "Version": "v1.0" },
        tags: [subject, "Interactive"],
      },
    ],
    quickActions: [
      { id: "explore", label: "Explore Items", icon: "compass", actionType: "filter" },
    ],
  };
}
