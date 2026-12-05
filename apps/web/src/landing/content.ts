import {
  Activity,
  Building,
  FileSearch,
  HeartHandshake,
  KeyRound,
  MessageSquarePlus,
  ScanSearch,
  ShieldCheck,
  Smartphone,
  type LucideIcon,
} from "lucide-react";

export interface Benefit {
  icon: LucideIcon;
  title: string;
  description: string;
}

export const BENEFITS: Benefit[] = [
  {
    icon: ShieldCheck,
    title: "Report Safely",
    description: "Share workplace concerns confidentially.",
  },
  {
    icon: Smartphone,
    title: "Multiple Channels",
    description: "Access support through Web, USSD, and missed calls.",
  },
  {
    icon: FileSearch,
    title: "Track Your Case",
    description: "Follow your report and receive updates.",
  },
  {
    icon: HeartHandshake,
    title: "Get Support",
    description: "Connect with appropriate support services.",
  },
  {
    icon: Building,
    title: "Build a Safer Workplace",
    description: "Help create a better working environment.",
  },
];

export interface ProcessStep {
  number: string;
  icon: LucideIcon;
  title: string;
  description: string;
}

export const PROCESS_STEPS: ProcessStep[] = [
  {
    number: "01",
    icon: MessageSquarePlus,
    title: "Report Your Concern",
    description: "Safely share your workplace concern.",
  },
  {
    number: "02",
    icon: KeyRound,
    title: "Get a Case ID",
    description: "Receive a unique confidential case reference.",
  },
  {
    number: "03",
    icon: ScanSearch,
    title: "Independent Review",
    description: "Your report is reviewed by the appropriate support team.",
  },
  {
    number: "04",
    icon: HeartHandshake,
    title: "Get the Right Support",
    description: "Connect with relevant support and assistance.",
  },
  {
    number: "05",
    icon: Activity,
    title: "Track Progress",
    description: "Check your case status and updates.",
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQS: FaqItem[] = [
  {
    question: "Is my report confidential?",
    answer:
      "Factory Voice is designed to protect your privacy. You can share a concern without creating an account, and case updates are accessed with a private case code and PIN.",
  },
  {
    question: "Do I need an account to report a concern?",
    answer:
      "No. You can submit a workplace concern without signing up. After submitting, you receive a confidential case reference so you can follow up safely.",
  },
  {
    question: "Can I get support without using the website?",
    answer:
      "Yes. The platform is designed to support multiple access channels, including the web, USSD, and missed calls, so workers can reach help in the way that works for them.",
  },
  {
    question: "How do I follow up on my case?",
    answer:
      "Use your 8-digit case code and 4-digit PIN in the Track a Case area to view your case status and any available updates.",
  },
];
