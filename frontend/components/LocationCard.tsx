interface Location {
  name: string;
  city?: string;
  formatted_address?: string;
  latitude?: number;
  longitude?: number;
  mapped: boolean;
}

interface LocationCardProps {
  location: Location;
  index: number;
  isSelected: boolean;
  onClick: () => void;
}

export default function LocationCard({
  location,
  index,
  isSelected,
  onClick,
}: LocationCardProps) {
  const label = String.fromCharCode(65 + index);
  const hasCords = location.mapped && 
                   typeof location.latitude === 'number' && 
                   typeof location.longitude === 'number';

  return (
    <div
      onClick={onClick}
      className={`border rounded-lg p-3.5 transition relative ${
        hasCords ? 'cursor-pointer hover:shadow-md' : 'opacity-55 cursor-default'
      } ${
        isSelected ? 'border-blue-500 border-2 p-[13px]' : 'border-gray-300'
      }`}
    >
      {isSelected && (
        <div className="absolute top-0 left-0 w-full h-0.5 bg-blue-500 rounded-t-lg" />
      )}
      
      <div className="flex items-center gap-2 mb-1">
        <div className={`w-[22px] h-[22px] rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0 ${
          hasCords ? 'bg-red-500' : 'bg-gray-400'
        }`}>
          {label}
        </div>
        <div className="font-semibold text-gray-800 text-[15px]">
          {location.name || 'Unknown location'}
        </div>
      </div>
      
      {location.city && (
        <div className="text-[13px] text-gray-600 ml-[30px] mb-1">{location.city}</div>
      )}
      
      {location.formatted_address && (
        <div className="text-xs text-gray-500 ml-[30px]">{location.formatted_address}</div>
      )}
      
      {!hasCords && (
        <div className="text-[11px] text-red-600 ml-[30px] mt-0.5">⚠ Could not be mapped</div>
      )}
    </div>
  );
}
