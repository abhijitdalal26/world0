import type { Company } from "./layout";
import { hasStory, overview } from "./overview";

// A business model is shared by companies doing the same job. The examples
// come from the island's own sourced catalog, never from another company.
const activities: Record<string, string> = {
  "Commercial banking and financial services":
    "provides bank accounts, loans and payment services to individuals and businesses",
  "Oil and gas production, refining or transport":
    "supplies fuels and other petroleum products to consumers and industrial customers",
  "Insurance and risk management":
    "provides insurance to help customers cover the cost of unexpected losses",
  "Diversified holdings and investment management":
    "owns stakes in several businesses and invests in their growth",
  "Pharmaceutical research and medicines":
    "researches, develops and sells medicines used to treat patients",
  "Capital markets and investment services":
    "helps investors buy, sell or manage financial assets",
  "Industrial machinery and automation":
    "supplies equipment that manufacturers use to operate and automate production lines",
  "Electricity and utility infrastructure":
    "supplies energy to homes and businesses through power plants or distribution networks",
  "Retail stores and online shopping":
    "buys goods from suppliers and sells them to shoppers through its retail stores",
  "Business and IT services":
    "helps organizations build, modernize and operate their software and computer systems",
  "Memory, processors and storage technology":
    "makes memory chips that store data in computers, phones and servers",
  "Mining and resource production":
    "extracts and processes raw materials for manufacturers and energy producers",
  "Construction and public infrastructure":
    "builds infrastructure for cities, transport operators and other major customers",
  "Medical equipment and life sciences":
    "supplies medical technologies used in patient care or laboratory research",
  "Vehicles and transport manufacturing":
    "manufactures and sells vehicles and supplies replacement parts and services",
  "Food processing and distribution":
    "supplies food and agricultural products to businesses in the food industry",
  "Network infrastructure and cloud security":
    "helps organizations protect networks, devices and data against cyber threats",
  "Packaged consumer goods and beverages":
    "makes and sells branded consumer goods through retail distributors",
  "Restaurants and food services":
    "operates restaurant brands that sell meals and drinks to consumers",
  "Telecommunications networks":
    "connects households and businesses to the internet and sells communications services",
  "Equipment for semiconductor production":
    "supplies chip factories with tools used to process or inspect silicon wafers",
  "Aerospace systems and engineering":
    "supplies aircraft manufacturers and operators with equipment and engineering services",
  "Diversified international trade and investment":
    "trades goods across borders and invests in the businesses that produce and distribute them",
  "Card payments and consumer finance":
    "issues payment cards and provides credit to customers",
  "Industrial gases and chemicals":
    "supplies gases and related technology for factories and healthcare providers",
  "Fashion, lifestyle and accessories":
    "designs and sells fashion and accessories through a portfolio of brands",
  "Property ownership and real estate":
    "owns and leases properties to businesses",
  "Components and industrial electronics":
    "supplies components that connect electrical and electronic systems",
  "Travel booking and accommodation":
    "operates hotels and licenses its brands to other hotel owners",
  "Consumer appliances and devices":
    "makes electronic devices and appliances for homes and businesses",
  "Healthcare services and administration":
    "manages health coverage and coordinates care for members",
  "Medicine distribution and healthcare supply":
    "distributes medicines and healthcare supplies to pharmacies and care providers",
  "Passenger aviation":
    "flies passengers and cargo and runs a frequent flyer program",
  "Steel, metals and building materials":
    "produces steel for construction and manufacturing",
  "Computers, servers and technology distribution":
    "distributes hardware and software to technology resellers and service providers",
};
// The source taxonomy combines several distinct activities under broad headings.
const special: Record<string, string> = {};
for (const [ids, work] of [
  [
    "2222.SR 0857.HK XOM CVX PBR EC",
    "produces oil and natural gas and processes crude oil into fuels and other products",
  ],
  [
    "BP SHEL TTE",
    "produces oil and natural gas and sells fuels, lubricants and energy to customers",
  ],
  [
    "EQNR",
    "produces oil and natural gas from offshore fields and develops renewable power projects",
  ],
  [
    "IOC.NS",
    "refines crude oil and supplies fuels and lubricants through its distribution network",
  ],
  [
    "VALE",
    "mines iron ore and other metals used in steelmaking and manufacturing",
  ],
  [
    "VOW3.DE",
    "builds cars and trucks across several brands and offers vehicle financing and mobility services",
  ],
  [
    "MBG.DE",
    "makes luxury cars and vans and offers financing and leasing to buyers",
  ],
  ["F", "makes cars, pickups and vans for drivers and commercial fleets"],
  ["RACE", "builds luxury sports cars and competes in motor racing"],
  [
    "002594.SZ",
    "manufactures electric and hybrid vehicles and makes batteries for transport and energy storage",
  ],
  [
    "GE",
    "builds aircraft engines and provides maintenance and repair services to aircraft operators",
  ],
  [
    "SIE.DE",
    "builds systems that automate factories, manage buildings and power rail transport",
  ],
  [
    "DHL.DE FDX UPS",
    "delivers parcels and helps businesses move goods through international supply chains",
  ],
  [
    "CVS",
    "runs pharmacies, manages prescription drug benefits and offers health insurance",
  ],
  ["AZN LLY NVS", "researches, develops and sells prescription medicines"],
  [
    "KO",
    "develops beverage brands and sells concentrates to bottlers that make and distribute drinks",
  ],
  [
    "PG UL",
    "makes household and personal care products sold through retailers",
  ],
  [
    "MC.PA",
    "owns luxury brands in fashion, leather goods, jewelry, cosmetics and wine and spirits",
  ],
  [
    "SBUX",
    "runs coffee shops and sells packaged coffee and ready-to-drink beverages",
  ],
  [
    "WMT",
    "sells groceries and general merchandise through supermarkets, online stores and membership warehouses",
  ],
  [
    "COST",
    "runs membership warehouses where households and businesses can buy groceries and other goods in bulk",
  ],
  [
    "HD",
    "sells tools, building materials and home improvement supplies to households and contractors",
  ],
  [
    "BABA",
    "runs online marketplaces and offers cloud computing and logistics services to businesses",
  ],
  [
    "SVTMF",
    "invests in retail, property development and banking in the Philippines",
  ],
  ["PM MO BTI", "manufactures and sells tobacco and nicotine products"],
  ["600519.SS", "produces and sells baijiu, a Chinese distilled spirit"],
  ["BUD", "brews and distributes beer under international and local brands"],
  [
    "FMX",
    "operates convenience stores and distributes beverages through its bottling business",
  ],
  [
    "SAP",
    "sells software that helps companies manage finances, supply chains, purchasing and employees",
  ],
  [
    "QCOM",
    "designs mobile processors and modems and licenses wireless technology to device manufacturers",
  ],
  [
    "SONY",
    "makes electronics and image sensors, runs the PlayStation gaming business and produces music and films",
  ],
  [
    "7974.T",
    "develops video games, consoles and accessories and licenses its characters for entertainment and merchandise",
  ],
  ["PDD", "runs online marketplaces where merchants sell directly to shoppers"],
  [
    "3690.HK",
    "connects customers with local restaurants, shops and hotels for delivery and bookings",
  ],
  [
    "SPOT",
    "streams music, podcasts and audiobooks and earns money from subscriptions and advertising",
  ],
  [
    "005930.KS",
    "makes Galaxy phones, televisions and appliances, and supplies memory chips, displays and chip manufacturing services to other companies",
  ],
  [
    "ORCL",
    "sells database software, cloud computing and applications that companies use to manage finances, supply chains and staff",
  ],
  [
    "INTC",
    "designs processors for personal computers and servers and manufactures chips in its own factories",
  ],
  [
    "NFLX",
    "produces and licenses films and series for its streaming service. It earns money from subscriptions and advertising",
  ],
  [
    "DIS",
    "produces films and television, runs streaming services and theme parks, and licenses its characters for merchandise",
  ],
  [
    "TCS.NS",
    "builds and runs software systems for businesses, including cloud services, data analysis and technology consulting",
  ],
  [
    "6178.T",
    "delivers mail and parcels and provides banking and insurance through its group companies",
  ],
  [
    "VIE.PA",
    "supplies drinking water, treats wastewater and manages waste, recycling and energy services",
  ],
  [
    "V MA",
    "operates a payment network connecting customers’ banks with businesses that accept cards and digital payments",
  ],
  [
    "MRSH",
    "helps organizations assess risks, arrange insurance and manage employee benefits",
  ],
  [
    "CME ICE",
    "operates financial exchanges and provides clearing services that help buyers and sellers settle trades",
  ],
  [
    "SPGI",
    "provides credit ratings, financial data and market indexes to investors and businesses",
  ],
  ["BLK BX", "manages investment funds for institutions and other investors"],
  [
    "CSCO ANET",
    "builds network equipment and software that move data between computers and data centers",
  ],
  [
    "NET",
    "helps website owners deliver content faster, protect their sites and run applications on its network",
  ],
  [
    "PLTR",
    "builds software that combines data from different systems so businesses and government agencies can analyze it and coordinate operations",
  ],
  [
    "SHOP",
    "helps merchants set up online stores, process payments and manage sales across websites and physical shops",
  ],
  [
    "APP",
    "provides advertising software that helps app creators attract users and earn money from ads",
  ],
  [
    "ADP",
    "processes payroll and helps employers manage benefits, taxes and personnel records",
  ],
  [
    "TXN ADI",
    "designs chips that convert signals from sensors, control power and connect electronics to the physical world",
  ],
  [
    "MRVL",
    "designs chips for moving and processing data in networks, storage systems and data centers",
  ],
  [
    "2454.TW",
    "designs processors and wireless chips for smartphones, televisions and other connected devices",
  ],
  [
    "WDC STX",
    "makes hard drives and storage systems for computers and data centers",
  ],
  [
    "PAA ET EPD ENB",
    "transports and stores energy products through pipelines and terminals",
  ],
  [
    "COP 0883.HK ONGC.NS",
    "explores for oil and natural gas and sells what it produces",
  ],
  [
    "CPG.L ARMK SW.PA",
    "runs catering and facility services for workplaces and institutions",
  ],
  [
    "SECU-B.ST",
    "provides on-site guarding, patrols and remote security monitoring",
  ],
  [
    "ISS.CO",
    "manages workplaces for employers, including cleaning, catering and building services",
  ],
  [
    "6098.T",
    "runs job search sites and staffing services that connect employers with job seekers",
  ],
  [
    "TEP.PA CNXC",
    "runs customer support and other business processes for client companies",
  ],
  [
    "BKNG ABNB",
    "connects travelers with accommodation providers and handles bookings through online platforms",
  ],
  [
    "HCA",
    "operates hospitals and outpatient centers that provide medical care",
  ],
  ["SGO.PA", "manufactures building materials for construction and renovation"],
  [
    "UNP",
    "moves goods by rail for farms, manufacturers and other freight customers",
  ],
  ["0992.HK", "makes personal computers, mobile devices and servers"],
  ["HPQ", "makes personal computers, printers and printing supplies"],
  ["SMCI", "builds servers and storage systems for data centers"],
  ["DE", "makes tractors, harvesting equipment and construction machinery"],
  ["267250.KS", "builds ships, marine engines and construction equipment"],
  [
    "GEV ENR.F",
    "supplies power producers and utilities with turbines and electricity grid equipment",
  ],
  [
    "SU.PA ETN",
    "supplies equipment to distribute, manage and protect electrical power",
  ],
  [
    "EL.PA",
    "makes prescription lenses, glasses and sunglasses and runs optical stores",
  ],
  [
    "RBLX",
    "runs a platform where people create, share and play games and buy virtual items",
  ],
  [
    "AMD",
    "designs processors and graphics chips for PCs, game consoles, servers and AI systems",
  ],
  [
    "ARM",
    "licenses processor designs and chip architecture to companies that build their own chips",
  ],
  [
    "UBER",
    "connects riders with drivers, customers with delivery couriers and shippers with freight carriers",
  ],
  [
    "BRK-B",
    "owns businesses in insurance, rail transport, energy, manufacturing and retail and holds investments in other public companies",
  ],
  [
    "REVOLUT",
    "provides app-based accounts, cards, transfers and currency exchange for consumers and businesses",
  ],
  [
    "RAMP",
    "helps companies control spending with corporate cards, expense management and bill payments",
  ],
  [
    "DEEL RIPPLING",
    "helps employers hire, pay and manage workers across countries",
  ],
  [
    "CANVA",
    "provides collaborative design software for creating presentations, graphics, videos and documents",
  ],
  [
    "DATABRICKS",
    "helps organizations store and analyze data, train machine learning models and build AI applications",
  ],
])
  for (const id of ids.split(" ")) special[id] = work;

function verb(topic: string) {
  if (
    /^(Passenger cars|Passenger vehicles|Cars|Premium vehicles|Luxury cars|Motorcycles|Electric transport|Heavy machinery|Battery cells|Sports cars|Computing processors|Power chips|Personal computers|Game hardware|Sports footwear|Packaged bread|Household products|Drink concentrates|Cosmetics|Beverages|Packaged foods|Personal care)/.test(
      topic,
    )
  )
    return "makes and sells";
  if (
    /^(Prescription medicines|Medicines|Pharmaceuticals|Diagnostics|Innovative medicines)/.test(
      topic,
    )
  )
    return "develops";
  if (
    /^(Supercenters|Members-only|Home improvement|Supermarkets|Coffeehouses|Online marketplaces|Grocery and household retail)/.test(
      topic,
    )
  )
    return "operates";
  if (
    /^(Oil|Petroleum|Offshore oil|Offshore petroleum|Fuel|Fuels|Iron ore|Energy production)/.test(
      topic,
    )
  )
    return "works in";
  if (/^(Grocery|General merchandise|Groceries|Luxury fashion)/.test(topic))
    return "sells";
  if (
    /banking|infrastructure|services|software|delivery|distribution|networks|connectivity|transport|communications|tools|advice|flights|coverage|insurance|supply|financ|booking|payment|systems|data storage|computing|enterprise|commerce|solutions/i.test(
      topic,
    )
  )
    return "provides";
  return "specializes in";
}
const list = new Intl.ListFormat("en");
export function businessSummary(c: Company) {
  if (hasStory(c.id)) return overview(c).join(" ");
  const topic = c.about
    .replace(/\.$/, "")
    .replace(/^(?!Latin )[A-Z](?=[a-z])/, (ch) => ch.toLowerCase());
  const work =
    special[c.id] ?? activities[c.about] ?? verb(c.about) + " " + topic;
  const lead = c.name + " " + work + ".";
  const examples = (c.products ?? []).filter(
    (p) => !lead.toLowerCase().includes(p.toLowerCase()),
  );
  // Include a different end of the product range instead of three adjacent models.
  const picks =
    examples.length > 4
      ? [
          examples[0],
          examples[Math.floor(examples.length / 2)],
          examples.at(-1)!,
        ]
      : examples.slice(0, 3);
  return picks.length
    ? lead + " Examples include " + list.format(picks) + "."
    : lead;
}
