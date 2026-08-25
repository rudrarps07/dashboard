// Destination catalog and product ID mappings
const DESTINATION_MAP = {
    1392: "Singapore, Malaysia",
    1391: "Vietnam",
    1008: "Singapore, Malaysia, Thailand, Indonesia",
    1131: "Singapore, Malaysia, Indonesia",
    1121: "Vietnamobile",
    1124: "Japan",
    1165: "United Kingdom",
    1219: "United States",
    1294: "Europe 33 Countries",
    1038: "Thailand",
    1135: "United Arab Emirates",
    1130: "Australia",
    1110: "Indonesia",
    1225: "Hong Kong & Macau",
    1353: "Turkey",
    1169: "Switzerland",
    1126: "South Korea",
    1023: "Saudi Arabia",
    1132: "Maldives",
    1158: "Sri Lanka",
    1223: "Singapore",
    1313: "Malaysia",
    1202: "Thailand, Vietnam, Cambodia",
    1239: "Philippines",
    1204: "Qatar",
    1256: "Oman",
    1113: "Bali (Indonesia)"
};

function getDestinationForProduct(productId) {
    if (DESTINATION_MAP[productId]) {
        return DESTINATION_MAP[productId];
    }
    return `eSIM Plan #${productId}`;
}

if (typeof module !== "undefined") {
    module.exports = { DESTINATION_MAP, getDestinationForProduct };
}
