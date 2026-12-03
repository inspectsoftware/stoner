const ID = /^\d{17,20}$/;
const MENTION = /^<#(\d{17,20})>$/;
const LINK = /^https?:\/\/(?:\w+\.)?discord(?:app)?\.com\/channels\/\d{17,20}\/(\d{17,20})\/?$/;

export function channelIdOf(input: string): string | null {
  const text = input.trim();
  if (ID.test(text)) return text;
  return MENTION.exec(text)?.[1] ?? LINK.exec(text)?.[1] ?? null;
}
