import { BookOpen, Crown, Moon, Sprout, Star, Sun } from 'lucide-react';
import { KidsAvatarId } from '../../utils/kidsHifzStore';

export function renderAvatarIcon(avatarId: KidsAvatarId, className = 'w-5 h-5') {
  switch (avatarId) {
    case 'sprout':
      return <Sprout className={className} />;
    case 'moon':
      return <Moon className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'sun':
      return <Sun className={className} />;
    case 'star':
    default:
      return <Star className={className} />;
  }
}
