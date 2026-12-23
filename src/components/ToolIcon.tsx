import {
  Archive,
  FileImage,
  FilePenLine,
  GitMerge,
  ImagePlus,
  Minimize2,
  RotateCw,
  ScanLine,
  Scissors,
  ShieldCheck,
  Sparkles,
  Type,
} from 'lucide-react';
import type { ToolIconKey } from '../../shared/toolsCatalog';

interface ToolIconProps {
  icon: ToolIconKey;
  className?: string;
}

export function ToolIcon({ icon, className = 'w-5 h-5' }: ToolIconProps) {
  switch (icon) {
    case 'file-pen':
      return <FilePenLine className={className} strokeWidth={1.75} />;
    case 'sparkles':
      return <Sparkles className={className} strokeWidth={1.75} />;
    case 'minimize-2':
      return <Minimize2 className={className} strokeWidth={1.75} />;
    case 'scan-line':
      return <ScanLine className={className} strokeWidth={1.75} />;
    case 'type':
      return <Type className={className} strokeWidth={1.75} />;
    case 'image-plus':
      return <ImagePlus className={className} strokeWidth={1.75} />;
    case 'file-image':
      return <FileImage className={className} strokeWidth={1.75} />;
    case 'merge':
      return <GitMerge className={className} strokeWidth={1.75} />;
    case 'scissors':
      return <Scissors className={className} strokeWidth={1.75} />;
    case 'archive':
      return <Archive className={className} strokeWidth={1.75} />;
    case 'rotate-cw':
      return <RotateCw className={className} strokeWidth={1.75} />;
    case 'shield-lock':
      return <ShieldCheck className={className} strokeWidth={1.75} />;
  }
}
