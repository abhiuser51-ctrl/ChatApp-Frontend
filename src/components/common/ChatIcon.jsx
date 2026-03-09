import React from "react";
import { MessageCircle } from "lucide-react";

const ChatIcon = () => {
    return (
        <div className="flex-1 flex items-center justify-center bg-gray-50 dark:bg-gray-900 border-l border-white/10">
            <div className="text-center p-8 max-w-sm rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10">
                <div
                    className="bg-linear-to-r from-emerald-500 to-teal-600 
                p-4 rounded-full inline-block mx-auto mb-4"
                >
                    <MessageCircle size={50} className="text-white" />
                </div>
                <p className="text-gray-800 dark:text-gray-100 text-lg font-medium">Welcome to FlowTask Chat</p>
                <p className="text-gray-500 text-sm mt-2">Select a channel to start messaging</p>
            </div>
        </div>
    );
};

export default ChatIcon;
