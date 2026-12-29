export default function diffSequence(
  aLength: number, bLength: number,
  isCommon: (aIndex: number, bIndex: number) => boolean,
  foundSubsequence: (count: number, aIndex: number, bIndex: number) => void
): void
