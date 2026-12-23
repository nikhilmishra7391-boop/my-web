import { BRAND } from '../config/brand';
import { PDF_TOOLS_CATALOG, type PdfToolDefinition } from '../../shared/toolsCatalog';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  onSelectTool: (tool: PdfToolDefinition) => void;
}

export function Footer({ onSelectTool }: FooterProps) {
  const editTools = PDF_TOOLS_CATALOG.slice(0, 6);
  const organizeTools = PDF_TOOLS_CATALOG.slice(6, 12);

  return (
    <footer className="bg-[#F8FAFC] text-[#475569]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <BrandLogo />
            <p className="mt-4 text-[14px] leading-[1.6] text-[#475569] max-w-xs">
              {BRAND.tagline}
            </p>
            <p className="mt-4 text-[13px] text-[#64748B]">{BRAND.supportEmail}</p>
          </div>

          <div className="lg:col-span-3">
            <h3 className="font-display text-[13px] font-semibold text-[#172554]">
              Edit & Convert
            </h3>
            <ul className="mt-4 space-y-2.5 text-[14px]">
              {editTools.map((tool) => (
                <li key={tool.id}>
                  <button
                    type="button"
                    onClick={() => onSelectTool(tool)}
                    className="hover:text-[#172554] transition-colors cursor-pointer text-left"
                  >
                    {tool.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="font-display text-[13px] font-semibold text-[#172554]">
              Organize & Security
            </h3>
            <ul className="mt-4 space-y-2.5 text-[14px]">
              {organizeTools.map((tool) => (
                <li key={tool.id}>
                  <button
                    type="button"
                    onClick={() => onSelectTool(tool)}
                    className="hover:text-[#172554] transition-colors cursor-pointer text-left"
                  >
                    {tool.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="font-display text-[13px] font-semibold text-[#172554]">
              Product
            </h3>
            <ul className="mt-4 space-y-2.5 text-[14px]">
              <li>
                <a href="#tools" className="hover:text-[#172554] transition-colors">
                  All Tools
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[#172554] transition-colors">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#plans" className="hover:text-[#172554] transition-colors">
                  Subscription Plans
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-[#172554] transition-colors">
                  FAQ
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-[#172554] transition-colors">
                  Contact
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[13px] text-[#64748B]">
          <p>
            © {BRAND.copyrightYear} {BRAND.legalEntity} All rights reserved.
          </p>
          <p>Configurable placeholder brand · Ready for future deployment</p>
        </div>
      </div>
    </footer>
  );
}
