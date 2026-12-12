import type { AgentKey } from "@/convex/agentCatalog";
// Change the extension here if your file is .webp / .jpg
import officeBackground from "@/public/office/office-bg.webp";

export { officeBackground };

// width ÷ height of the background image (read from the file itself).
export const OFFICE_ASPECT = officeBackground.width / officeBackground.height;

export type OfficeSeat = {
  image: string;
  left: number; // % of the picture's width, measured from the left edge
  top: number; // % of the picture's height, measured from the top edge
  width: number; // % of the picture's width (height follows the image)
  labelY?: number; // moves the Idle/Working bubble, in % of the person's own height
};

export const OFFICE_SEATS: Record<AgentKey, OfficeSeat> = {
  researcher: { image: "/office/researcher.webp", left: 11.3, top: 31, width: 12.4 },
  reviewer: { image: "/office/reviewer.webp", left: 38.9, top: 16.5, width: 11.4 },
  tester: { image: "/office/tester.webp", left: 71.2, top: 37.4, width: 11.4 },
  developer: { image: "/office/developer.webp", left: 45.5, top: 57.5, width: 12.7 },
};

export const STAGE_LABELS: Record<string, string> = {
  research: "Researching the repository",
  development: "Implementing the change",
  baseline_testing: "Running baseline tests",
  testing: "Running tests",
  final_verification: "Running the final verification",
  review: "Reviewing the diff",
};