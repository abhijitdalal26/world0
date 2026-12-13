// Illustrations of operations, not claims of building ownership or co-location.
const catalog = [
  [
    "Data center · server hall",
    "AMZN GOOG MSFT META AAPL ORCL CRWV BABA IBM BIDU TCEHY",
    "Rows of racks hold servers. The overhead trays carry connections and the cooling units remove heat from the hall.",
  ],
  [
    "Warehouse · order fulfillment",
    "AMZN WMT JD BABA MELI COST TGT HD LOW KR DHL.DE UPS FDX SYY CAH MCK ITX.MC TSCO.L",
    "Stock moves from numbered racks to a packing conveyor. Forklifts handle pallets while smaller parcels travel to dispatch.",
  ],
  [
    "Cleanroom · wafer fabrication",
    "TSM INTC 005930.KS MU 000660.KS TXN IFX.DE ADI",
    "Filtered air keeps particles away from silicon wafers. Sealed tools process many chips together on each disc.",
  ],
  [
    "Robotic assembly line",
    "TSLA TM F GM VOW3.DE BMW.DE MBG.DE 005380.KS 002594.SZ HMC RACE STLA RNO.PA 7201.T 000270.KS M&M.NS",
    "Robot arms reach across the production line to join body panels. The shell travels onward for paint and final assembly.",
  ],
  [
    "Container terminal · quay crane",
    "MAERSK-B.CO",
    "A crane spans the quay and vessel, transferring containers between the ship and yard.",
  ],
  [
    "Hydroelectric dam",
    "600900.SS IBE.MC ENEL.MI",
    "Water descending through turbines drives generators. Spillways carry excess water past the powerhouse.",
  ],
  [
    "Electrical substation",
    "NEE ENEL.MI IBE.MC SO EOAN.DE KEP",
    "Transformers change voltage between the transmission network and local distribution lines. Insulators support the overhead conductors.",
  ],
  [
    "Telecom tower",
    "T VZ DTE.DE 0941.HK BHARTIARTL.NS MTN.JO ORA.PA AMX 0728.HK 0762.HK",
    "Directional antennas serve different sectors around the mast. Ground cabinets connect the radio equipment to the wider network.",
  ],
  [
    "Satellite ground station",
    "SPCX AMZN",
    "Ground antennas connect satellites with terrestrial networks. The dishes illustrate a gateway rather than a home receiver.",
  ],
  [
    "Recording studio",
    "SPOT SONY CMCSA DIS NFLX",
    "Microphones feed separate channels on a mixing console. Acoustic panels help control reflections during recording.",
  ],
  [
    "Freight rail yard",
    "UNP",
    "A locomotive assembles railcars for the next leg of an overland shipment.",
  ],
  [
    "Cargo aircraft · loading apron",
    "FDX UPS DHL.DE AMZN",
    "Freight moves from the sorting hub to the aircraft in loading units. The apron connects the warehouse and flight operations.",
  ],
  [
    "Aircraft assembly hall",
    "AIR.PA BA",
    "The wings, fuselage and tail meet at final assembly. Work platforms give teams access along the airframe.",
  ],
] as const;
export type Facility = (typeof catalog)[number][0];
const entries = new Map<string, Facility[]>();
for (const [name, ids] of catalog)
  for (const id of ids.split(" "))
    entries.set(id, [...(entries.get(id) ?? []), name]);
export const facilities = (id: string) => entries.get(id) ?? [];
export const facility = (id: string, name: string) =>
  facilities(id).find((v) => v === name);
export function facilityNote(id: string, name: string) {
  const key = facility(id, name);
  if (key)
    return catalog.find((r) => r[0] === key)![2] + " Illustrative layout.";
}
const sources: Record<string, string[]> = {
  AMZN: [
    "https://aws.amazon.com/sustainability/data-centers/",
    "https://www.aboutamazon.com/news/devices/eero-enterprise-wifi-business",
  ],
  AAPL: [
    "https://images.apple.com/hr/environment/pdf/Apple_Environmental_Progress_Report_2025.pdf#page=100",
  ],
  TSM: [
    "https://ro.careers.tsmc.com/job/Phoenix-Manufacturing-Specialist-AZ-85083/1051750766/",
  ],
  "IBE.MC": [
    "https://www.iberdrola.com/about-us/power/hydroelectric-energy/environmental-impact-hydroelectric-power-plants",
  ],
  "ENEL.MI": ["https://www.enelgreenpower.com/our-projects/operating"],
};
export function facilitySource(id: string, name: string) {
  return sources[id]?.[facilities(id).findIndex((x) => x === name)];
}
