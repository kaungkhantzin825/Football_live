const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const cors = require('cors');
const { scrapeVideoData } = require('./videoScraper');
const { scrapeHomepage } = require('./homepageScraper');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Store scraped data in memory (you can use a database for production)
let scrapedData = {
    lastUpdated: null,
    data: []
};

// Function to scrape data from socoliveeio.com
async function scrapeWebsite() {
    try {
        console.log('Starting to scrape socoliveeio.com homepage...');
        
        // Use Puppeteer-based scraper for better results
        const result = await scrapeHomepage();
        
        console.log('Puppeteer scrape result:', {
            totalMatches: result.totalMatches,
            dataLength: result.data.length,
            firstItemKeys: result.data.length > 0 ? Object.keys(result.data[0]) : []
        });
        
        scrapedData = result;
        
        console.log(`Successfully scraped ${result.totalMatches} matches with room IDs`);
        return scrapedData;

    } catch (error) {
        console.error('Error scraping website:', error.message);
        console.error('Puppeteer scraper failed, using fallback');
        
        // Fallback to basic scraping if Puppeteer fails
        console.log('Falling back to basic scraping...');
        try {
            const response = await axios.get('https://socoliveeio.com/', {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
                },
                timeout: 10000
            });

            const $ = cheerio.load(response.data);
            const extractedData = [];

            $('a[href*="/room/"]').each((index, element) => {
                const href = $(element).attr('href');
                const roomIdMatch = href.match(/\/room\/(\d+)/);
                
                if (roomIdMatch) {
                    const roomId = roomIdMatch[1];
                    const scheduleIdMatch = href.match(/scheduleId=(\d+)/);
                    const scheduleId = scheduleIdMatch ? scheduleIdMatch[1] : '';
                    
                    extractedData.push({
                        id: index + 1,
                        roomId: roomId,
                        scheduleId: scheduleId,
                        title: $(element).text().trim() || `Room ${roomId}`,
                        roomUrl: `https://socoliveeio.com/room/${roomId}${scheduleId ? '?scheduleId=' + scheduleId : ''}`,
                        videoApiUrl: `http://localhost:3000/api/room/${roomId}/video`,
                        extractedAt: new Date().toISOString()
                    });
                }
            });

            console.log(`Fallback scraper found ${extractedData.length} room links`);

            scrapedData = {
                lastUpdated: new Date().toISOString(),
                totalMatches: extractedData.length,
                data: extractedData
            };

            return scrapedData;
        } catch (fallbackError) {
            console.error('Fallback scraping also failed:', fallbackError.message);
            throw error;
        }
    }
}

// Function to scrape specific room/match data
async function scrapeRoomData(roomId, scheduleId = '') {
    try {
        console.log(`Scraping room data for room: ${roomId}`);
        
        const url = scheduleId ? 
            `https://socoliveeio.com/room/${roomId}?scheduleId=${scheduleId}` : 
            `https://socoliveeio.com/room/${roomId}`;
            
        const response = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5',
                'Accept-Encoding': 'gzip, deflate, br',
                'Connection': 'keep-alive',
                'Upgrade-Insecure-Requests': '1'
            },
            timeout: 15000
        });

        const $ = cheerio.load(response.data);
        
        // Extract room/match specific data
        const roomData = {
            roomId: roomId,
            scheduleId: scheduleId,
            url: url,
            extractedAt: new Date().toISOString(),
            
            // Match information
            matchTitle: $('title').text().trim() || '',
            roomNumber: $('.room-number, .phong-so').text().trim() || '',
            
            // Live data
            score: $('.score, .ti-so, .diem-so').text().trim() || '',
            time: $('.time, .thoi-gian, .match-time').text().trim() || '',
            status: $('.status, .trang-thai, .live-status').text().trim() || '',
            
            // Team information
            homeTeam: $('.home-team, .doi-nha, .team-home').text().trim() || '',
            awayTeam: $('.away-team, .doi-khach, .team-away').text().trim() || '',
            
            // Additional match details
            league: $('.league, .giai-dau, .tournament').text().trim() || '',
            venue: $('.venue, .san-van-dong, .stadium').text().trim() || '',
            
            // Chat and interaction data
            chatMessages: [],
            viewers: $('.viewers, .nguoi-xem, .online-count').text().trim() || '0',
            
            content: [],
            
          
            pageTitle: $('title').text().trim(),
            metaDescription: $('meta[name="description"]').attr('content') || '',
            
            // Raw data for debugging
            rawText: $('body').text().replace(/\s+/g, ' ').trim().substring(0, 1000)
        };

       
        $('.chat-message, .tin-nhan, .message').each((index, element) => {
            const message = {
                user: $(element).find('.user, .nguoi-dung').text().trim(),
                text: $(element).find('.text, .noi-dung').text().trim(),
                time: $(element).find('.time, .thoi-gian').text().trim()
            };
            if (message.text) {
                roomData.chatMessages.push(message);
            }
        });

      
        $('div, span, p').each((index, element) => {
            const text = $(element).text().trim();
            if (text.length > 10 && text.length < 200 && !text.includes('script') && !text.includes('style')) {
                roomData.content.push({
                    type: element.tagName,
                    text: text,
                    class: $(element).attr('class') || ''
                });
            }
        });

        // Limit content to prevent huge responses
        roomData.content = roomData.content.slice(0, 20);
        roomData.chatMessages = roomData.chatMessages.slice(0, 50);

        console.log(`Successfully scraped room ${roomId} data`);
        return roomData;

    } catch (error) {
        console.error(`Error scraping room ${roomId}:`, error.message);
        throw error;
    }
}




app.get('/api/matches', async (req, res) => {
    try {
        console.log('API /api/matches called - scraping fresh data...');
        
        // Always get fresh data
        const result = await scrapeHomepage();
        
        res.json({
            success: true,
            message: 'Live matches retrieved successfully',
            timestamp: new Date().toISOString(),
            totalMatches: result.totalMatches,
            matches: result.data
        });
    } catch (error) {
        console.error('Error in /api/matches:', error.message);
        res.status(500).json({
            success: false,
            message: 'Error retrieving matches',
            error: error.message,
            timestamp: new Date().toISOString()
        });
    }
});


app.get('/api/ping', async (req, res) => {
    try {
        // If data is older than 5 minutes, refresh it
        const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
        const lastUpdate = scrapedData.lastUpdated ? new Date(scrapedData.lastUpdated) : null;
        
        if (!lastUpdate || lastUpdate < fiveMinutesAgo) {
            await scrapeWebsite();
        }

        res.json({
            success: true,
            message: 'Live matches retrieved successfully',
            timestamp: new Date().toISOString(),
            lastUpdated: scrapedData.lastUpdated,
            totalMatches: scrapedData.totalMatches || scrapedData.data.length,
            matches: scrapedData.data,
            usage: {
                getRoomVideo: 'Use videoApiUrl from each match to get video stream',
                example: scrapedData.data.length > 0 ? scrapedData.data[0].videoApiUrl : 'http://localhost:3000/api/room/{roomId}/video'
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error retrieving data',
            error: error.message,
            timestamp: new Date().toISOString()
        });
    }
});


app.get('/api/refresh', async (req, res) => {
    try {
        const data = await scrapeWebsite();
        res.json({
            success: true,
            message: 'Data refreshed successfully',
            timestamp: new Date().toISOString(),
            totalMatches: data.totalMatches || data.data.length,
            matches: data.data,
            usage: {
                getRoomVideo: 'Use videoApiUrl from each match to get video stream',
                example: data.data.length > 0 ? data.data[0].videoApiUrl : 'http://localhost:3000/api/room/{roomId}/video'
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error refreshing data',
            error: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Get specific room/match data with VIDEO extraction
app.get('/api/room/:roomId/video', async (req, res) => {
    try {
        const { roomId } = req.params;
        const { scheduleId } = req.query;
        
        if (!roomId) {
            return res.status(400).json({
                success: false,
                message: 'Room ID is required',
                timestamp: new Date().toISOString()
            });
        }

        console.log(`Video API called for room: ${roomId}`);
        const videoData = await scrapeVideoData(roomId, scheduleId);
        
        // Filter to only include actual video stream URLs
        const streamUrls = videoData.videoSources.streamUrls.filter(url => {
            // Only include URLs that contain video streaming patterns
            return url.includes('.flv') || 
                   url.includes('.m3u8') || 
                   url.includes('.mp4') || 
                   url.includes('.ts') ||
                   (url.includes('stream') && url.includes('scstream.net'));
        });
        
        // Also get M3U8 and video URLs
        const allVideoUrls = [
            ...videoData.videoSources.m3u8Urls,
            ...videoData.videoSources.videoUrls,
            ...streamUrls
        ];
        
        res.json({
            success: true,
            message: 'Video stream URLs retrieved successfully',
            timestamp: new Date().toISOString(),
            roomId: roomId,
            scheduleId: scheduleId || '',
            streamUrls: allVideoUrls,
            hasVideo: allVideoUrls.length > 0
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error retrieving video data',
            error: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Get specific room/match data
app.get('/api/room/:roomId', async (req, res) => {
    try {
        const { roomId } = req.params;
        const { scheduleId } = req.query;
        
        if (!roomId) {
            return res.status(400).json({
                success: false,
                message: 'Room ID is required',
                timestamp: new Date().toISOString()
            });
        }

        const roomData = await scrapeRoomData(roomId, scheduleId);
        
        res.json({
            success: true,
            message: 'Room data retrieved successfully',
            timestamp: new Date().toISOString(),
            roomData: roomData
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error retrieving room data',
            error: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Get data status
app.get('/api/status', (req, res) => {
    res.json({
        success: true,
        lastUpdated: scrapedData.lastUpdated,
        totalMatches: scrapedData.totalMatches,
        totalItems: scrapedData.data ? scrapedData.data.length : 0,
        dataStructure: scrapedData.data && scrapedData.data.length > 0 ? Object.keys(scrapedData.data[0]) : [],
        sampleMatch: scrapedData.data && scrapedData.data.length > 0 ? scrapedData.data[0] : null,
        serverTime: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// Debug endpoint to see raw data
app.get('/api/debug', (req, res) => {
    res.json({
        scrapedData: scrapedData,
        dataLength: scrapedData.data ? scrapedData.data.length : 0,
        firstItem: scrapedData.data && scrapedData.data.length > 0 ? scrapedData.data[0] : null
    });
});

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        message: 'Socoliveeio Data Crawler API',
        mainEndpoint: {
            matches: '/api/matches - Get all live matches with room IDs, titles, images'
        },
        otherEndpoints: {
            roomVideo: '/api/room/:roomId/video - Get room VIDEO data (M3U8, FLV streaming URLs)',
            room: '/api/room/:roomId - Get specific room/match data'
        },
        examples: {
            getAllMatches: 'GET /api/matches',
            getMatchVideo: 'GET /api/room/285067/video',
            getMatchDetails: 'GET /api/room/285067'
        },
        timestamp: new Date().toISOString()
    });
});

// Start server
app.listen(PORT, async () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`API endpoints:`);
    console.log(`- GET http://localhost:${PORT}/api/ping`);
    console.log(`- GET http://localhost:${PORT}/api/refresh`);
    console.log(`- GET http://localhost:${PORT}/api/status`);
    
    // Initial scrape on startup
    try {
        await scrapeWebsite();
        console.log('Initial data scraping completed');
    } catch (error) {
        console.log('Initial scraping failed, will retry on first API call');
    }
});