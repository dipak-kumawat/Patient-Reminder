import React from 'react';
import {
  AlertCircle,
  Bell,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';

interface PaperIconProps {
  name: string;
  color?: string;
  size: number;
}

export const PaperIcon: React.FC<PaperIconProps> = ({ name, color, size }) => {
  switch (name) {
    case 'close':
      return <X size={size} color={color} />;
    case 'check':
      return <Check size={size} color={color} />;
    case 'plus':
      return <Plus size={size} color={color} />;
    case 'magnify':
      return <Search size={size} color={color} />;
    case 'calendar':
      return <Calendar size={size} color={color} />;
    case 'clock':
      return <Clock size={size} color={color} />;
    case 'bell':
      return <Bell size={size} color={color} />;
    case 'delete':
      return <Trash2 size={size} color={color} />;
    case 'chevron-left':
      return <ChevronLeft size={size} color={color} />;
    case 'chevron-right':
      return <ChevronRight size={size} color={color} />;
    case 'alert-circle':
      return <AlertCircle size={size} color={color} />;
    default:
      return <Info size={size} color={color} />;
  }
};
