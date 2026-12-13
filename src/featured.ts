const tesla = "https://www.tesla.com/support/";
const dragon = "https://www.spacex.com/vehicles/dragon";
const starlink = "https://www.starlink.com/";
const driving = tesla + "fsd";
const shared = tesla + "powershare";
const ride = tesla + "robotaxi/cybercab";
const accessories = starlink + "public-files/accessories_guide_standard.pdf";
const energy = tesla + "energy/";
export const highlights: Record<string, [string, string]> = {
  "TWINSCAN NXE": [
    "These machines use extreme ultraviolet light to print circuit patterns on wafers for logic and memory chips.",
    "https://www.asml.com/en/products/euv-lithography-systems",
  ],
  "TWINSCAN EXE": [
    "The EXE family uses a wider range of light angles to print finer features than earlier EUV systems.",
    "https://www.asml.com/en/products/euv-lithography-systems",
  ],
  "TWINSCAN NXT": [
    "This family includes both immersion and dry scanners that use deep ultraviolet light to print chip layers.",
    "https://www.asml.com/en/products/duv-lithography-systems",
  ],
  YieldStar: [
    "Optical measurements show how well the patterns on different layers of a wafer line up.",
    "https://www.asml.com/en/products/metrology-and-inspection-systems",
  ],
  "HMI eScan": [
    "Electron beams scan wafers for defects while chips are being made.",
    "https://www.asml.com/en/products/metrology-and-inspection-systems",
  ],
  "Computational lithography": [
    "Software models how a pattern will print and helps engineers correct distortions.",
    "https://www.asml.com/en/products/computational-lithography",
  ],
  "TWINSCAN EXE:5200B": [
    "This high numerical aperture EUV scanner is designed for volume production of advanced logic and DRAM chips.",
    "https://www.asml.com/en/products/euv-lithography-systems",
  ],
  "TWINSCAN NXE:3800E": [
    "Chipmakers use this EUV scanner for high-volume production of 2 nm logic chips and advanced DRAM.",
    "https://www.asml.com/en/products/euv-lithography-systems",
  ],
  "TWINSCAN NXT:2050i": [
    "This immersion scanner prints patterns on 300 mm wafers using deep ultraviolet light.",
    "https://www.asml.com/en/products/duv-lithography-systems",
  ],
  "YieldStar 500": [
    "This optical tool checks layer alignment before the wafer is etched.",
    "https://www.asml.com/en/products/metrology-and-inspection-systems",
  ],
  "YieldStar 1390": [
    "This optical system measures alignment after etching, so engineers can check the pattern left on the wafer.",
    "https://www.asml.com/en/products/metrology-and-inspection-systems",
  ],
  "HMI eScan 1100": [
    "Multiple electron beams inspect wafers for defects during chip production.",
    "https://www.asml.com/en/products/metrology-and-inspection-systems",
  ],
  "HMI eP5": [
    "Engineers use this electron beam system to measure tiny features and detect defects during development and production.",
    "https://www.asml.com/en/products/metrology-and-inspection-systems",
  ],
  "PAS 5500 refurbishment": [
    "ASML refurbishes older PAS 5500 systems so chipmakers can put them back into service.",
    "https://www.asml.com/en/products",
  ],
  "Fab equipment support": [
    "Service engineers and applications specialists help keep lithography systems running at chip factories.",
    "https://www.asml.com/en/products",
  ],
  "Solar installations": [
    "Prologis uses warehouse roofs for solar panels, leaving the loading bays and truck lanes below available for deliveries. The array layout is illustrative.",
    "https://ir.prologis.com/financials/sec-filings/content/0001193125-26-115132/0001193125-26-115132.pdf#page=5",
  ],
  "Logistics warehouses": [
    "Multiple loading bays let trucks back up to the warehouse floor to transfer goods. The parked trucks illustrate how tenants use the site.",
    "https://www.prologis.com/",
  ],
  "Warehouse services": [
    "The marked lanes show where trucks approach individual loading bays. This model illustrates a distribution site.",
    "https://www.prologis.com/",
  ],
  "Model 3": [
    "A four-door electric sedan. Look for the low roofline and the long sweep of dark glass over the cabin.",
    "https://www.tesla.com/model3",
  ],
  "Model Y": [
    "An electric crossover with a taller cabin and a rear liftgate.",
    "https://www.tesla.com/modely",
  ],
  "Model X": [
    "An electric SUV known for its upward-opening rear doors.",
    "https://www.tesla.com/modelx",
  ],
  "Model S": [
    "A low, streamlined electric liftback with a panoramic glass roof.",
    "https://www.tesla.com/models",
  ],
  Cybertruck: [
    "An electric pickup with flat stainless steel panels and a sharply angled roof.",
    "https://www.tesla.com/cybertruck",
  ],
  Megapack: [
    "A large battery system for electricity grids. Multiple units can store energy together and deliver it when demand rises.",
    "https://www.tesla.com/megapack",
  ],
  "GeForce RTX": [
    "A family of graphics processors for gaming and creative work. The fans in this illustration cool the fins over the processor.",
    "https://www.nvidia.com/en-us/geforce/graphics-cards/",
  ],
  Robotaxi: [
    "Tesla’s ride service pairs a rider app with vehicles in participating service areas. The miniature circuit is an illustration.",
    ride,
  ],
  Cybercab: [
    "Tesla’s purpose-built robotaxi concept has a two-seat cabin. Open Robotaxi to see the silver cab drive around a miniature circuit.",
    ride,
  ],
  "Robotaxi app": [
    "Riders request trips and manage the ride from a phone.",
    ride,
  ],
  "Full Self-Driving (Supervised)": [
    "Tesla’s driver assistance software requires active driver supervision. The car on this track is an illustration of the feature.",
    driving,
  ],
  "Actually Smart Summon": [
    "A supervised parking feature that lets a driver call a supported vehicle through the Tesla app.",
    driving,
  ],
  Autopark: [
    "Parking assistance for supported vehicles. The driver remains responsible for supervision.",
    driving,
  ],
  Autopilot: [
    "Tesla’s driving assistance suite includes traffic-aware cruise control and steering assistance.",
    tesla + "autopilot",
  ],
  "Sentry Mode": [
    "A parked vehicle can monitor activity around it using the vehicle cameras.",
    tesla + "vehicle-safety-security-features",
  ],
  Dashcam: [
    "The cameras can capture video of a trip for local playback.",
    tesla + "vehicle-safety-security-features",
  ],
  "Dog Mode": [
    "A parked climate setting with an on-screen cabin temperature display.",
    "https://www.tesla.com/ownersmanual/modely/en_us/Owners_Manual.pdf",
  ],
  "Camp Mode": [
    "A parked climate mode designed around extended use of cabin amenities.",
    "https://www.tesla.com/ownersmanual/modely/en_us/Owners_Manual.pdf",
  ],
  Powershare: [
    "Compatible Cybertrucks can supply power to devices or provide home backup with supported equipment.",
    shared,
  ],
  "Mobile Connector": [
    "Portable charging equipment that travels with the vehicle.",
    shared,
  ],
  "Universal Wall Connector": [
    "A fixed home charging unit for compatible vehicles.",
    shared,
  ],
  "Tesla Outlet Adapter": [
    "An accessory for supplying power to compatible devices from a vehicle.",
    shared,
  ],
  "Virtual Power Plant": [
    "Coordinated home batteries can supply grid capacity at times of high demand.",
    energy + "virtual-power-plant/",
  ],
  Autobidder: [
    "Software for managing the dispatch and market participation of energy storage systems.",
    energy + "tesla-software/autobidder",
  ],
  "Powerwall 3": [
    "The home battery integrates a solar inverter in the same unit.",
    energy + "powerwall/learn/what-expect-powerwall-3",
  ],
  "Crew Dragon": [
    "A reusable spacecraft for transporting people to and from orbit.",
    dragon,
  ],
  "Cargo Dragon": [
    "Dragon’s cargo configuration transports supplies to orbit and returns payloads to Earth.",
    dragon,
  ],
  Dragon: [
    "SpaceX’s family of reusable capsules includes crew and cargo configurations.",
    dragon,
  ],
  "Smallsat Rideshare": [
    "Multiple small satellites share a launch, giving operators a way to book space on the same flight.",
    "https://rideshare.spacex.com/",
  ],
  "Starlink Router Mini": [
    "A compact Wi-Fi router for expanding connectivity within a Starlink network.",
    starlink + "public/shop/products/us-consumer-mini-router",
  ],
  "Starlink Mesh": [
    "Additional routers can extend local Wi-Fi coverage beyond the main router.",
    starlink + "support/article/57f4bd5c-4125-2210-8bb2-30c90b558b7b",
  ],
  "Starlink Aviation": [
    "Satellite internet service for supported aircraft.",
    starlink + "aviation",
  ],
  "Starlink Roam": [
    "A portable satellite internet offering for travelers.",
    starlink + "roam",
  ],
  "Starlink Residential": [
    "A satellite internet service for home users.",
    starlink + "residential",
  ],
  "Starlink Performance": [
    "A higher-performance terminal family for demanding installations.",
    starlink + "business",
  ],
  "Starlink Mini": [
    "A compact satellite internet kit designed for portability.",
    starlink + "mini",
  ],
  "Starlink Standard": [
    "A satellite internet terminal and networking kit.",
    accessories,
  ],
  "Starlink Pivot Mount": [
    "An adjustable roof mounting accessory for the terminal.",
    accessories,
  ],
  "Starlink Pipe Adapter": [
    "A mounting accessory that connects a terminal to a pole.",
    accessories,
  ],
  "Starlink Ethernet Cable": [
    "A wired network connection for compatible equipment.",
    accessories,
  ],
  "Direct to Cell": [
    "A satellite service designed to extend mobile coverage through partner carriers.",
    "https://www.starlink.com/direct-to-cell",
  ],
};
