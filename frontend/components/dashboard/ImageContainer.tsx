import Image from "next/image";
import { User } from "lucide-react";

interface ImageContainerProps {
  src?: string | null;
  alt: string;
  tailcs?: string;
  stylus?: React.CSSProperties;
  priority?: boolean;
}

const ImageContainer = ({ src, alt = "", tailcs, stylus, priority }: ImageContainerProps) => {
  return (
    <div className="relative w-16 h-16 sm:w-24 sm:h-24">
      {/* Main container - Simple and clean */}
      <div className="relative w-full h-full rounded-full border-3 border-white/40 bg-white/10 backdrop-blur-sm p-1.5 sm:p-2 shadow-lg">
        <div className="w-full h-full rounded-full overflow-hidden border border-white/30 bg-white flex items-center justify-center bg-gray-100">
          {src ? (
            <Image
              src={src}
              alt={alt}
              width={120}
              height={120}
              className={tailcs}
              style={stylus}
              priority={priority}
            />
          ) : (
            <User className="text-gray-400 w-12 h-12" />
          )}
        </div>
      </div>
    </div>
  );
};

export default ImageContainer;