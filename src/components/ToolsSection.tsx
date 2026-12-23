import { useMemo, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import {
  PDF_TOOLS_CATALOG,
  TOOL_CATEGORIES,
  type PdfToolDefinition,
  type ToolCategory,
} from '../../shared/toolsCatalog';
import { ToolIcon } from './ToolIcon';

interface ToolsSectionProps {
  onSelectTool: (tool: PdfToolDefinition) => void;
}

export function ToolsSection({ onSelectTool }: ToolsSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All Tools' | ToolCategory>('All Tools');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTools = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return PDF_TOOLS_CATALOG.filter((tool) => {
      const matchesCategory =
        selectedCategory === 'All Tools' || tool.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!query) return true;
      return (
        tool.name.toLowerCase().includes(query) ||
        tool.shortDescription.toLowerCase().includes(query) ||
        tool.category.toLowerCase().includes(query)
      );
    });
  }, [selectedCategory, searchQuery]);

  return (
    <section id="tools" className="bg-[#F8FAFC] border-b border-[#E2E8F0] py-20 sm:py-24">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-2xl">
            <h2
              className="font-display text-[28px] sm:text-[36px] font-bold tracking-[-0.025em] leading-[1.18] text-[#172554]"
              style={{ textWrap: 'balance' }}
            >
              PDF tools built for everyday document work
            </h2>
            <p className="mt-3 text-[15px] sm:text-[16px] leading-[1.6] text-[#475569]">
              Launch the PDF Editor, Edit Any Text, or any page and conversion tool directly in your browser. Files stay local with zero watermarks on export.
            </p>
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Filter tools by name..."
              aria-label="Filter PDF tools"
              className="w-full h-11 pl-10 pr-9 rounded-xl border border-[#E2E8F0] bg-white text-[14px] text-[#172554] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#1E40AF] focus:border-[#1E40AF] transition-shadow"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="p-1 text-[#64748B] hover:text-[#172554] absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Interactive category filter controls */}
        <div
          role="tablist"
          aria-label="PDF tool categories"
          className="mt-8 inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-[#E2E8F0]"
        >
          {TOOL_CATEGORIES.map((category) => {
            const isActive = selectedCategory === category;
            return (
              <button
                key={category}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setSelectedCategory(category)}
                className={`px-4 py-2 text-[13px] font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF] ${
                  isActive
                    ? 'bg-[#172554] text-white'
                    : 'text-[#475569] hover:text-[#172554] hover:bg-[#F8FAFC]'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Tools Grid */}
        {filteredTools.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-[#E2E8F0] bg-white p-12 text-center">
            <p className="text-[16px] font-semibold text-[#172554]">No tools match "{searchQuery}"</p>
            <p className="mt-1.5 text-[14px] text-[#475569]">
              Try searching for terms like editor, merge, scan, or compress.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All Tools');
              }}
              className="mt-5 px-4 py-2 text-[14px] font-medium text-[#172554] bg-[#F8FAFC] hover:bg-[#EEF2FF] border border-[#E2E8F0] rounded-lg transition-colors cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredTools.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool)}
                className="group text-left rounded-2xl bg-white border border-[#E2E8F0] p-6 shadow-soft hover:shadow-soft-hover hover:border-[#CBD5E1] transition-all duration-150 flex flex-col h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF] focus-visible:ring-offset-2"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="w-11 h-11 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#1E40AF] group-hover:bg-[#172554] group-hover:border-[#172554] group-hover:text-white transition-colors duration-150 shrink-0">
                    <ToolIcon icon={tool.icon} className="w-5 h-5" />
                  </div>
                  <ArrowUpRight
                    className="w-4 h-4 text-[#94A3B8] group-hover:text-[#1E40AF] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-150 shrink-0 mt-1"
                    aria-hidden="true"
                  />
                </div>

                <h3 className="mt-5 font-display text-[17px] font-semibold tracking-[-0.015em] text-[#172554]">
                  {tool.name}
                </h3>
                <p className="mt-2 text-[14px] leading-[1.55] text-[#475569] flex-1">
                  {tool.shortDescription}
                </p>

                <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-[12px] text-[#64748B]">
                  <span className="truncate">{tool.category}</span>
                  <span className="whitespace-nowrap shrink-0 font-mono tabular-nums text-[#64748B]">
                    {tool.index}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
