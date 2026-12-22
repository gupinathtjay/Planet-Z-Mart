import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import type { DatabaseSchema } from './schema';
import type { Product } from '../../src/types/store';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'planetzmart.json');

function createSeedDatabase(): DatabaseSchema {
  const now = new Date();
  const isoNow = now.toISOString();
  const daysAgo = (days: number) =>
    new Date(now.getTime() - days * 86400_000).toISOString();

  const adminPassword =
    process.env.ADMIN_DEFAULT_PASSWORD?.trim() || 'Admin@123';
  const customerPassword =
    process.env.CUSTOMER_DEFAULT_PASSWORD?.trim() || 'Customer@123';
  if (
    process.env.NODE_ENV === 'production' &&
    !process.env.ADMIN_DEFAULT_PASSWORD?.trim()
  ) {
    console.warn(
      '[Planet Z Mart] Seeding fresh DB without ADMIN_DEFAULT_PASSWORD set. Change the seeded admin password immediately after signing in.'
    );
  }
  const adminPasswordHash = bcrypt.hashSync(adminPassword, 10);
  const customerPasswordHash = bcrypt.hashSync(customerPassword, 10);

  const categories = [
    {
      id: 'cat-gadgets',
      name: 'Premium Gadgets',
      slug: 'gadgets',
      description:
        'Precision-engineered audio, desktop charging stations, and daily carry tech.',
      imageUrl: '/src/assets/images/prod_gadget_earbuds_1794926562068.jpg',
      sortOrder: 1,
    },
    {
      id: 'cat-watches',
      name: 'Premium Imported Watches',
      slug: 'imported-watches',
      description:
        'Chronograph and automatic timepieces crafted with sapphire glass and steel.',
      imageUrl: '/src/assets/images/prod_watch_chronograph_1794926561969.jpg',
      sortOrder: 2,
    },
    {
      id: 'cat-laptop-backpacks',
      name: 'Premium Laptop Backpacks',
      slug: 'laptop-backpacks',
      description:
        'Structured ballistic-nylon commuter packs with suspended laptop protection.',
      imageUrl: '/src/assets/images/prod_backpack_laptop_1794926563186.jpg',
      sortOrder: 3,
    },
    {
      id: 'cat-hardshell-backpacks',
      name: 'Premium HardShell Backpacks',
      slug: 'hardshell-backpacks',
      description:
        'Sculpted polycarbonate armor packs built for weather resistance and security.',
      imageUrl: '/src/assets/images/prod_backpack_hardshell_1794926562869.jpg',
      sortOrder: 4,
    },
  ];

  const products: Product[] = [
    {
      id: 'prod-binlihuan-classic',
      name: "BINLIHUAN genuine goods watch men's classic simple foreign trade men's waterproof fashion in stock wholesale a generation of hair",
      slug: 'binlihuan-classic-waterproof-quartz-watch',
      sku: 'BINLIHUAN-SL68-2024',
      categoryId: 'cat-watches',
      categoryName: 'Premium Imported Watches',
      categorySlug: 'imported-watches',
      shortDescription:
        'Classic 40mm slim quartz dress watch with sub-seconds dial, daily waterproof protection, quartz glass mirror, and supple leather strap.',
      description:
        'A refined men’s dress timepiece by BINLIHUAN crafted with an ultra-slim 9mm alloy case, 40mm slate dial featuring an offset sub-seconds register, high-hardness coated quartz glass mirror, and breathable embossed leather strap with a classic pin buckle. Powered by a Domestic SL68 quartz movement with daily waterproof resistance.',
      price: 1850,
      originalPrice: 2450,
      stock: 25,
      isAvailable: true,
      isFeatured: true,
      featuredOrder: 1,
      isBestSeller: true,
      salesCount: 0,
      rating: null,
      reviewCount: 0,
      isDemoData: false,
      images: [
        '/assets/products/binlihuan/01_desk_hero.png',
        '/assets/products/binlihuan/09_dial_macro.png',
        '/assets/products/binlihuan/07_wrist_classic.png',
        '/assets/products/binlihuan/08_wrist_formal.png',
        '/assets/products/binlihuan/02_table_lifestyle.png',
      ],
      showcaseImages: [
        '/assets/products/binlihuan/10_intro_spec.png',
        '/assets/products/binlihuan/01_desk_hero.png',
        '/assets/products/binlihuan/02_table_lifestyle.png',
        '/assets/products/binlihuan/03_waterproof.png',
        '/assets/products/binlihuan/04_leather_strap.png',
        '/assets/products/binlihuan/05_movement_exploded.png',
        '/assets/products/binlihuan/06_glass_mirror.png',
        '/assets/products/binlihuan/07_wrist_classic.png',
        '/assets/products/binlihuan/08_wrist_formal.png',
        '/assets/products/binlihuan/09_dial_macro.png',
      ],
      specifications: [
        { id: 'spec-1', label: 'Brand', value: 'BINLIHUAN' },
        { id: 'spec-2', label: 'Whether To Import', value: 'No' },
        { id: 'spec-3', label: 'Print Logo', value: 'Can' },
        { id: 'spec-4', label: 'Processing And Customization', value: 'Yes' },
        { id: 'spec-5', label: 'Display Type', value: 'Pointer' },
        { id: 'spec-6', label: 'Applicable People', value: 'Male' },
        { id: 'spec-7', label: 'Style', value: 'Fashion' },
        { id: 'spec-8', label: 'Is It Patented Source Of Goods?', value: 'No' },
        { id: 'spec-9', label: 'Waterproof', value: 'Can' },
        { id: 'spec-10', label: 'Waterproof Performance', value: 'Daily Waterproof' },
        { id: 'spec-11', label: 'Movement Type', value: 'Quartz' },
        { id: 'spec-12', label: 'Movement Brand', value: 'Domestic' },
        { id: 'spec-13', label: 'Movement Model', value: 'SL68' },
        { id: 'spec-14', label: 'Thickness', value: '9mm' },
        { id: 'spec-15', label: 'Dial Diameter', value: '40mm' },
        { id: 'spec-16', label: 'Bottom Type', value: 'Ordinary' },
        { id: 'spec-17', label: 'Mirror Material', value: 'Quartz Glass Mirror' },
        { id: 'spec-18', label: 'Buckle Style', value: 'Pin Buckle' },
        { id: 'spec-19', label: 'Strap Material', value: 'Artificial Leather' },
        { id: 'spec-20', label: 'Shape Of The Dial', value: 'Round' },
        { id: 'spec-21', label: 'Case Material', value: 'Alloy' },
        { id: 'spec-22', label: 'Origin (Domestic)', value: 'Guangdong Province' },
        { id: 'spec-23', label: 'Colour', value: "Men's Watches" },
        { id: 'spec-24', label: 'Year/Season Of Launch', value: 'Winter 2024' },
      ],
      sellerInfo: {
        sellerId: 'BBBQmshCGIUE0q0YOgvhqc-Aw',
        name: 'BBBQmshCGIUE0q0YOgvhqc-Aw',
        storeName: 'BBBQmshCGIUE0q0YOgvhqc-Aw',
        level: '4.1',
        deliveryScore: '3.4',
        itemScore: '4.1',
        serviceScore: '4',
      },
      colors: ['Slate Grey / Black Leather'],
      brand: 'BINLIHUAN',
      model: 'SL68',
      createdAt: isoNow,
      updatedAt: isoNow,
    },
  ];

  const demoOrders = [
    {
      id: 'ord-demo-1',
      orderNumber: 'PZM-20261015-1041',
      userId: 'user-customer-1',
      customerName: 'Tariq Rahman',
      customerEmail: 'customer@planetzmart.com',
      customerPhone: '+880 1711-000111',
      deliveryAddress: 'House 24, Road 11, Banani',
      city: 'Dhaka',
      deliveryInstructions: 'Call upon arrival at gate.',
      paymentMethod: 'cod' as const,
      paymentReference: '',
      paymentStatus: 'paid' as const,
      orderStatus: 'delivered' as const,
      items: [
        {
          productId: 'prod-chronograph-navy',
          productName: 'Meridian Navy Chronograph Watch',
          productSlug: 'meridian-navy-chronograph-watch',
          productImage: '/src/assets/images/prod_watch_chronograph_1794926561969.jpg',
          unitPrice: 16500,
          quantity: 1,
          selectedColor: 'Midnight Navy / Gold',
          lineTotal: 16500,
        },
      ],
      subtotal: 16500,
      discountAmount: 0,
      deliveryCharge: 0,
      totalAmount: 16500,
      createdAt: daysAgo(32),
      updatedAt: daysAgo(29),
    },
    {
      id: 'ord-demo-2',
      orderNumber: 'PZM-20261028-1042',
      userId: 'user-customer-1',
      customerName: 'Tariq Rahman',
      customerEmail: 'customer@planetzmart.com',
      customerPhone: '+880 1711-000111',
      deliveryAddress: 'House 24, Road 11, Banani',
      city: 'Dhaka',
      deliveryInstructions: 'Leave with building reception.',
      paymentMethod: 'bkash' as const,
      paymentReference: 'TRX892104BKM',
      paymentStatus: 'paid' as const,
      orderStatus: 'shipped' as const,
      items: [
        {
          productId: 'prod-earbuds-obsidian',
          productName: 'Obsidian ANC Studio Earbuds',
          productSlug: 'obsidian-anc-studio-earbuds',
          productImage: '/src/assets/images/prod_gadget_earbuds_1794926562068.jpg',
          unitPrice: 7800,
          quantity: 1,
          selectedColor: 'Matte Obsidian / Gold',
          lineTotal: 7800,
        },
        {
          productId: 'prod-backpack-commuter',
          productName: 'Apex Ballistic Commuter Backpack',
          productSlug: 'apex-ballistic-commuter-backpack',
          productImage: '/src/assets/images/prod_backpack_laptop_1794926563186.jpg',
          unitPrice: 5400,
          quantity: 1,
          selectedColor: 'Deep Charcoal Navy',
          lineTotal: 5400,
        },
      ],
      subtotal: 13200,
      discountAmount: 0,
      deliveryCharge: 0,
      totalAmount: 13200,
      createdAt: daysAgo(18),
      updatedAt: daysAgo(15),
    },
    {
      id: 'ord-demo-3',
      orderNumber: 'PZM-20261110-1043',
      userId: null,
      customerName: 'Nadia Karim (Sample Order)',
      customerEmail: 'nadia.sample@example.com',
      customerPhone: '+880 1819-223344',
      deliveryAddress: 'Flat 4B, Nasirabad Housing Society',
      city: 'Chattogram',
      deliveryInstructions: 'Evening delivery preferred.',
      paymentMethod: 'cod' as const,
      paymentReference: '',
      paymentStatus: 'unpaid' as const,
      orderStatus: 'pending' as const,
      items: [
        {
          productId: 'prod-backpack-hardshell',
          productName: 'Monolith Polycarbonate HardShell Pack',
          productSlug: 'monolith-polycarbonate-hardshell-pack',
          productImage: '/src/assets/images/prod_backpack_hardshell_1794926562869.jpg',
          unitPrice: 6850,
          quantity: 1,
          selectedColor: 'Matte Midnight Black',
          lineTotal: 6850,
        },
      ],
      subtotal: 6850,
      discountAmount: 0,
      deliveryCharge: 0,
      totalAmount: 6850,
      createdAt: daysAgo(6),
      updatedAt: daysAgo(6),
    },
    {
      id: 'ord-demo-4',
      orderNumber: 'PZM-20261114-1044',
      userId: null,
      customerName: 'Farhan Hossain (Sample Order)',
      customerEmail: 'farhan.sample@example.com',
      customerPhone: '+880 1911-556677',
      deliveryAddress: 'Road 7, Dhanmondi',
      city: 'Dhaka',
      deliveryInstructions: '',
      paymentMethod: 'nagad' as const,
      paymentReference: 'NGD773019',
      paymentStatus: 'pending_verification' as const,
      orderStatus: 'confirmed' as const,
      items: [
        {
          productId: 'prod-watch-automatic',
          productName: 'Sovereign Titanium Skeleton Automatic',
          productSlug: 'sovereign-titanium-skeleton-automatic',
          productImage: '/src/assets/images/prod_watch_automatic_1794926562555.jpg',
          unitPrice: 24900,
          quantity: 1,
          selectedColor: 'Gunmetal / Gold',
          lineTotal: 24900,
        },
      ],
      subtotal: 24900,
      discountAmount: 0,
      deliveryCharge: 0,
      totalAmount: 24900,
      createdAt: daysAgo(2),
      updatedAt: daysAgo(1),
    },
  ];

  return {
    users: [
      {
        id: 'user-admin-1',
        name: 'Planet Z Mart Admin',
        email: 'admin@planetzmart.com',
        phone: '+880 1700-000000',
        passwordHash: adminPasswordHash,
        role: 'admin',
        isActive: true,
        wishlistProductIds: [],
        createdAt: daysAgo(60),
      },
      {
        id: 'user-customer-1',
        name: 'Tariq Rahman',
        email: 'customer@planetzmart.com',
        phone: '+880 1711-000111',
        passwordHash: customerPasswordHash,
        role: 'customer',
        isActive: true,
        wishlistProductIds: [],
        createdAt: daysAgo(45),
      },
    ],
    addresses: [
      {
        id: 'addr-1',
        userId: 'user-customer-1',
        label: 'Home (Dhaka)',
        recipientName: 'Tariq Rahman',
        phone: '+880 1711-000111',
        streetAddress: 'House 24, Road 11, Banani',
        city: 'Dhaka',
        postalCode: '1213',
        isDefault: true,
      },
    ],
    categories,
    products,
    orders: demoOrders,
    promotions: [
      {
        id: 'promo-1',
        title: 'Upgrade Your Everyday.',
        subtitle:
          'Discover premium essentials that combine style, quality, and functionality across watches, gadgets, and structured carry.',
        ctaLabel: 'Shop Now',
        ctaLink: '/shop',
        imageUrl: '/src/assets/images/promo_upgrade_banner_1794926560929.jpg',
        discountCode: 'ELEVATE10',
        discountPercent: 10,
        isActive: true,
      },
    ],
    newsletterSubscribers: [
      {
        id: 'sub-1',
        email: 'collector.demo@example.com',
        createdAt: daysAgo(12),
      },
    ],
    reviews: [
      {
        id: 'rev-demo-1',
        productId: null,
        authorName: 'Arefin Chowdhury (Demo Profile)',
        authorLocation: 'Gulshan, Dhaka',
        rating: 5,
        comment:
          'Sample demonstration feedback: The packaging and build finish of the commuter backpack and chronograph timepiece exceeded expectations.',
        isDemo: true,
        createdAt: daysAgo(14),
      },
      {
        id: 'rev-demo-2',
        productId: null,
        authorName: 'Samira Tasnim (Demo Profile)',
        authorLocation: 'Dhanmondi, Dhaka',
        rating: 5,
        comment:
          'Sample demonstration feedback: Smooth Cash on Delivery coordination and attentive support when confirming product dimensions.',
        isDemo: true,
        createdAt: daysAgo(9),
      },
      {
        id: 'rev-demo-3',
        productId: null,
        authorName: 'Mahmudul Hasan (Demo Profile)',
        authorLocation: 'Chattogram',
        rating: 5,
        comment:
          'Sample demonstration feedback: The polycarbonate hardshell backpack protected my 15-inch workstation securely throughout weekly travel.',
        isDemo: true,
        createdAt: daysAgo(4),
      },
    ],
    contactMessages: [],
    storeSettings: {
      storeName: 'Planet Z Mart',
      tagline: 'Premium Picks. Elevated Living.',
      logoText: 'Planet Z Mart',
      contactEmail: 'support@planetzmart.com',
      contactPhone: '+880 1700-123456',
      contactAddress: 'Banani Road 11, Dhaka 1213, Bangladesh',
      announcementMessages: [
        'Welcome to Planet Z Mart — Premium Picks. Elevated Living.',
        'Discover Premium Gadgets, Imported Watches & Structured Backpacks.',
        'Complimentary delivery on orders over ৳5,000 · Use code ELEVATE10 for 10% off.',
      ],
      deliveryChargeDhaka: 80,
      deliveryChargeOutside: 150,
      freeDeliveryThreshold: 5000,
      paymentMethods: [
        {
          id: 'cod',
          name: 'Cash on Delivery',
          description: 'Pay in cash when your parcel is delivered to your doorstep.',
          instructions: 'Have exact or near-exact cash ready upon courier arrival.',
          enabled: true,
          isIntegratedGateway: false,
        },
        {
          id: 'bkash',
          name: 'bKash (Manual Verification)',
          description:
            'Send Money to our merchant number and enter your TrxID for manual verification.',
          instructions:
            'Note: Live automated bKash gateway is not connected. Send total via bKash Personal/Merchant to 01700-123456 and provide the Transaction ID below.',
          enabled: true,
          isIntegratedGateway: false,
        },
        {
          id: 'nagad',
          name: 'Nagad (Manual Verification)',
          description:
            'Transfer via Nagad and provide your TrxID for manual order confirmation.',
          instructions:
            'Note: Live automated Nagad gateway is not connected. Send total via Nagad to 01700-123456 and provide the Transaction ID below.',
          enabled: true,
          isIntegratedGateway: false,
        },
        {
          id: 'bank_transfer',
          name: 'Bank Transfer (Manual Verification)',
          description:
            'Direct bank deposit or NPSB transfer verified by our billing desk.',
          instructions:
            'Transfer to Planet Z Mart Operating A/C (City Bank Banani Branch, A/C 1402-998811-001) and enter your transfer reference.',
          enabled: true,
          isIntegratedGateway: false,
        },
      ],
      socialLinks: {
        facebook: 'https://facebook.com',
        instagram: 'https://instagram.com',
        youtube: 'https://youtube.com',
      },
      policies: {
        privacy:
          '1. Information We Collect: Planet Z Mart collects only the personal information you voluntarily provide when creating an account (name, email, phone number, cryptographically hashed password), placing an order (delivery address, city, order items, and manual payment reference IDs), submitting a product review or inquiry, or subscribing to store updates.\n\n' +
          '2. Browser Storage: This website uses browser localStorage strictly for essential shopping functionality—keeping your shopping cart, guest wishlist, and signed-in session token active. We do not sell, rent, or trade personal information, and we do not deploy third-party advertising trackers.\n\n' +
          '3. Payment Information Handling: Planet Z Mart does not collect or store credit/debit card numbers, banking passwords, or mobile wallet PINs on this website. Non-COD orders rely on customer-initiated transfers where you submit only a public Transaction/Reference ID for manual verification.\n\n' +
          '4. Data Sharing & Retention: Order delivery details are shared solely with courier partners as needed to deliver your parcel. You may update your profile or remove saved addresses anytime from your Account page, or email support@planetzmart.com to request data export or deletion.',
        terms:
          '1. Independent Retail Storefront & Trademarks: Planet Z Mart operates as an independent online retail store. All third-party brand names, product names, model numbers, and payment service names (such as bKash and Nagad) mentioned on this website remain the trademarks and intellectual property of their respective owners and are referenced solely for identification without implied affiliation, sponsorship, or endorsement. Store administrators are responsible for publishing only authorized descriptions and properly licensed or original product photography.\n\n' +
          '2. Product Listings, Pricing & Availability: All prices are listed in Bangladeshi Taka (BDT ৳) and are subject to stock availability and verification prior to dispatch. Planet Z Mart reserves the right to correct typographical or pricing errors and to cancel or adjust unconfirmed orders before shipment.\n\n' +
          '3. Orders & Payment Verification: Cash on Delivery and manual transfer verification (bKash, Nagad, Bank Transfer) are supported. Orders placed using manual transfers require a valid Transaction/Reference ID and remain subject to billing desk confirmation.\n\n' +
          '4. Return & Refund Policy: Coming soon. No active return or refund guarantee is currently offered at this launch stage.\n\n' +
          '5. Acceptable Use & Limitation of Liability: Users agree not to submit fraudulent orders, unlawful content, or abusive reviews. To the maximum extent permitted by applicable law, Planet Z Mart is not liable for indirect or consequential damages arising from store use or courier delays.',
        returns:
          'Coming soon.\n\nPlanet Z Mart does not currently offer a return or refund policy at this launch stage. Full return and refund terms will be published here later as the store grows. Please review product descriptions and specifications carefully before placing an order, or contact support@planetzmart.com with any pre-order questions.',
      },
      defaultSellerInfo: {
        sellerId: 'PZM-STORE-DHAKA',
        name: 'Planet Z Mart Official',
        storeName: 'Planet Z Mart',
        level: '4.9',
        deliveryScore: '4.8',
        itemScore: '4.9',
        serviceScore: '4.9',
      },
    },
  };
}

class EmbeddedDatabase {
  private data: DatabaseSchema;

  constructor() {
    this.data = this.loadOrInitialize();
  }

  private loadOrInitialize(): DatabaseSchema {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    if (fs.existsSync(DB_PATH)) {
      try {
        const raw = fs.readFileSync(DB_PATH, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseSchema;
        if (parsed && Array.isArray(parsed.products) && parsed.storeSettings) {
          return parsed;
        }
      } catch {
        // Re-initialize cleanly if corrupt
      }
    }

    const seed = createSeedDatabase();
    this.writeAtomic(seed);
    return seed;
  }

  private writeAtomic(nextData: DatabaseSchema): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const serialized = JSON.stringify(nextData, null, 2);
    const tmpPath = `${DB_PATH}.${process.pid}.tmp`;
    try {
      fs.writeFileSync(tmpPath, serialized, 'utf-8');
      fs.renameSync(tmpPath, DB_PATH);
    } catch {
      // Fallback for Windows file-lock / antivirus rename contention
      fs.writeFileSync(DB_PATH, serialized, 'utf-8');
      if (fs.existsSync(tmpPath)) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // Ignore cleanup errors
        }
      }
    }
  }

  public read(): DatabaseSchema {
    return this.data;
  }

  public update(mutator: (draft: DatabaseSchema) => void): DatabaseSchema {
    mutator(this.data);
    this.writeAtomic(this.data);
    return this.data;
  }
}

export const db = new EmbeddedDatabase();
