import { Transform, TransformFnParams } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim() : value);

const CAMPAIGN_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

/**
 * The utm_* tags of the outreach link the sender first arrived through ("utm_source=linkedin&utm_medium=dm"). Only
 * those five keys, each value up to 100 characters, survive; anything else or malformed is dropped, never a reason
 * to refuse the message.
 */
export const campaignTags = ({ value }: TransformFnParams): string | undefined => {
  if (typeof value !== 'string' || value.length > 1000) return undefined;
  const from = new URLSearchParams(value);
  const kept = new URLSearchParams();
  for (const k of CAMPAIGN_KEYS) {
    const v = from.get(k)?.trim();
    if (v && v.length <= 100) kept.set(k, v);
  }
  return kept.toString() || undefined;
};

export const CONTACT_TOPICS = ['sales', 'setup', 'billing', 'support', 'privacy', 'other'] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

/** A message from the public contact form. `website` is a honeypot: people never see it, so it must stay empty. */
export class ContactDto {
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(100) name: string;
  @Transform(trim) @IsEmail() @MaxLength(200) email: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(120) company?: string;
  @IsOptional() @Transform(trim) @Matches(/^$|^\+?[0-9 ()-]{6,20}$/, { message: 'Enter a phone number with digits only, for example +91 98765 43210' }) phone?: string;
  @IsIn(CONTACT_TOPICS) topic: ContactTopic;
  @Transform(trim) @IsString() @MinLength(10) @MaxLength(4000) message: string;
  @IsOptional() @IsString() @MaxLength(200) website?: string;
  /** Where the sender came from, see campaignTags. */
  @IsOptional() @Transform(campaignTags) @IsString() source?: string;
}
