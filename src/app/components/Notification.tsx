import Icon from './Icon';

const Notification = ({ message, isVisible }) => {
    if (!isVisible) return null;
    return (
        <div className="fixed top-24 right-4 z-50 bg-blue-600 text-white px-6 py-3 rounded-lg shadow-lg border-l-4 border-blue-400">
            <div className="flex items-center gap-3">
                <div className="w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                    <Icon name="check" className="w-3 h-3 text-white" />
                </div>
                {message}
            </div>
        </div>
    );
};
export default Notification;