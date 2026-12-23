/**
 * Configurable Brand Settings
 * Update values here to rebrand the entire application from a single file.
 */
export interface BrandConfig {
  name: string;
  tagline: string;
  domain: string;
  supportEmail: string;
  legalEntity: string;
  location: string;
  copyrightYear: number;
  uploadLimitMB: number;
}

export const BRAND: BrandConfig = {
  name: 'Paperline',
  tagline: 'Edit, convert, fill and manage your PDF documents with powerful tools.',
  domain: 'paperline.example',
  supportEmail: 'support@paperline.example',
  legalEntity: 'Paperline Documents Inc.',
  location: 'Global Cloud Workspace',
  copyrightYear: new Date().getFullYear(),
  uploadLimitMB: 50,
};
