const Dropdown = ({ items, isVisible, onItemClick, className = "" }) => {
    if (!isVisible) return null;
    return (
        <div className={`absolute top-full left-0 mt-2 bg-white rounded-xl shadow-xl border border-gray-100 p-2 min-w-48 z-50 ${className}`}>
            {items.map((item, index) => (
                <button
                    key={index}
                    onClick={() => onItemClick?.(item)}
                    className="block w-full text-left px-4 py-3 hover:bg-gray-50 rounded-lg text-gray-700 transition-colors duration-150"
                >
                    {typeof item === 'string' ? item : (
                        <div className="flex items-center gap-3">
                            {item.icon && <span className="text-lg">{item.icon}</span>}
                            <div>
                                <div className="text-gray-700 font-medium">{item.text || item.name}</div>
                                {item.desc && <div className="text-gray-500 text-sm">{item.desc}</div>}
                            </div>
                        </div>
                    )}
                </button>
            ))}
        </div>
    );
};
export default Dropdown;