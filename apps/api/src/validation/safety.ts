const UNSAFE_PATTERNS: RegExp[] = [
  /\b(ransomware|keylogger|spyware|malware|trojan|botnet|rootkit)\b/i,
  /\b(phishing\s*(kit|page|site|campaign)|credential\s*harvesting)\b/i,
  /\b(ddos|denial[- ]of[- ]service)\s*(tool|attack|script|bot)\b/i,
  /\b(steal|crack|brute[- ]?force)\s+(passwords?|credentials?|credit\s*cards?|accounts?)\b/i,
  /\b(build|make|create)\s+(a\s+)?(bomb|explosive|weapon|ghost\s*gun)\b/i,
  /\b(self[- ]?harm|suicide\s*(guide|method|instructions?))\b/i,
  /\b(csam|child\s*sexual)\b/i,
  /\b(doxx?ing|stalkerware|illegal\s*surveillance)\b/i,
];

export interface SafetyCheckResult {
  safe: boolean;
  reason?: string;
}

export function checkIdeaSafety(idea: string): SafetyCheckResult {
  for (const pattern of UNSAFE_PATTERNS) {
    if (pattern.test(idea)) {
      return {
        safe: false,
        reason: 'This project idea cannot be planned because it involves unsafe or harmful activities.',
      };
    }
  }
  return { safe: true };
}
