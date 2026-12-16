import type { Company } from "./layout";

// Short editorial summaries of the existing catalog. Each entry uses the
// corresponding company's productSource from the world snapshot.
const stories: Record<string, [string, string]> = {
  ASML: [
    "ASML builds machines that print tiny circuit patterns on silicon wafers.",
    "Chipmakers use its scanners to form successive layers. YieldStar checks that those layers line up, and HMI tools look for defects. ASML also develops software and refurbishes older machines.",
  ],
  ANT: [
    "Anthropic builds Claude, an AI assistant for writing, research and coding.",
    "Claude Code helps developers work with a codebase. Teams can use Claude for Enterprise or build Claude into their own software through the API.",
  ],
  OPENAI: [
    "OpenAI develops AI models and makes them available through ChatGPT and an API.",
    "ChatGPT supports voice conversations, image generation and research. Developers can use Codex for programming and the Agents SDK to build their own tools.",
  ],
  DEEPSEEK: [
    "DeepSeek develops language models for tasks such as reasoning and writing code.",
    "People can try the models in DeepSeek Chat. Developers can connect applications through the API. Its model families include DeepSeek-R1 and DeepSeek-V3.",
  ],
  MISTRAL: [
    "Mistral AI develops language models and the Le Chat assistant.",
    "Its models include Codestral for programming and Pixtral for working with images and text. Developers can access models through La Plateforme.",
  ],
  ELEVEN: [
    "ElevenLabs builds software that generates and transforms speech.",
    "ElevenReader turns written material into audio. Dubbing Studio helps adapt recordings for other languages, while ElevenLabs Agents supports interactive conversations.",
  ],
  PERPLEXITY: [
    "Perplexity builds AI search and research tools for individuals and teams.",
    "Comet puts search assistance inside a browser. Enterprise Pro is designed for organizations, and the Sonar API lets developers add search to other apps.",
  ],
  TSLA: [
    "Tesla makes electric vehicles, charging equipment and battery storage systems.",
    "Its vehicles range from the Model 3 sedan to the Semi truck. Powerwall stores electricity for homes, while Megapack serves larger projects such as grid storage.",
  ],
  SPCX: [
    "SpaceX launches spacecraft and provides satellite internet through Starlink.",
    "Falcon rockets carry payloads into orbit. Dragon transports crews and cargo. Starlink terminals connect customers on land, at sea and in the air.",
  ],
  NVDA: [
    "NVIDIA designs processors and software for graphics and AI computing.",
    "GeForce RTX powers games and graphics applications. In data centers, DGX systems combine GPUs for demanding workloads. Developers use CUDA to run calculations on those GPUs.",
  ],
  AAPL: [
    "Apple designs devices and the chips, operating systems and services that support them.",
    "The iPhone runs iOS and the Mac runs macOS. Apple also provides iCloud storage, distributes apps through the App Store and makes tools such as Xcode for developers.",
  ],
  MSFT: [
    "Microsoft makes business software, cloud services, computers and games.",
    "Azure provides cloud computing. Teams and Microsoft 365 support office work. Developers use Visual Studio and GitHub Copilot to write software. Xbox brings together consoles, games and subscriptions.",
  ],
  GOOG: [
    "Alphabet’s businesses include Google Search, digital advertising and cloud computing.",
    "It also runs YouTube, develops Android and Pixel devices and operates Waymo, a self-driving technology business. Businesses can reach customers through Google Ads and run software on Google Cloud.",
  ],
  AMZN: [
    "Amazon runs an online marketplace, a delivery network and Amazon Web Services.",
    "Its consumer businesses include Prime, Kindle and Alexa. AWS customers can rent computing capacity through EC2, store files in S3 and build AI applications with Bedrock.",
  ],
  META: [
    "Meta develops social networks, messaging apps and immersive computing devices.",
    "Facebook and Threads connect communities. Businesses use Meta Ads and WhatsApp Business to reach customers. Its hardware includes Quest headsets and Ray-Ban Meta glasses.",
  ],
  TSM: [
    "TSMC manufactures chips designed by other companies.",
    "Its manufacturing processes include N3 and N2. It also offers packaging technologies such as CoWoS that bring multiple chips together in a single package.",
  ],
  RDDT: [
    "Reddit hosts discussion communities organized around shared interests.",
    "People can search discussions with Reddit Answers. Reddit Pro helps businesses follow relevant conversations, and Reddit Ads lets them advertise to audiences.",
  ],
};

export const hasStory = (id: string) => id in stories;
const list = new Intl.ListFormat("en", { type: "conjunction" });
export function overview(c: Company) {
  const story = stories[c.id];
  if (story) return story;
  const work = c.about.replace(/^[A-Z](?=[a-z])/, (initial) =>
    initial.toLowerCase(),
  );
  const examples = c.products?.slice(0, 3) ?? [];
  if (c.blurb) {
    // Sourced text first; then what the company is known for and its size.
    const more = [
      c.blurb.detail,
      examples.length && `Known for ${list.format(examples)}.`,
      c.people &&
        `About ${c.people.toLocaleString("en-US")} employees.`,
    ].filter(Boolean);
    if (more.length) return [c.blurb.intro, more.join(" ")];
  }
  const areas = c.divisions.filter(
    (d) => !examples.some((p) => p.toLowerCase() === d.toLowerCase()),
  );
  const details = [];
  if (examples.length)
    details.push(`Examples include ${list.format(examples)}.`);
  if (areas.length)
    details.push(`The island also highlights ${list.format(areas)}.`);
  if (c.people)
    details.push(
      `The company has about ${c.people.toLocaleString("en-US")} employees.`,
    );
  return [`${c.name} focuses on ${work}.`, details.join(" ")];
}
