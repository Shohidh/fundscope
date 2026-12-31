export default function health(_request, response) {
    response.status(200).json({
        status: 'ok',
        providers: {
            nse: 'public reports and security-master archives',
            finEdgeHistorical: Boolean(process.env.FINEDGE_API_KEY),
        },
        checkedAt: new Date().toISOString(),
    });
}
