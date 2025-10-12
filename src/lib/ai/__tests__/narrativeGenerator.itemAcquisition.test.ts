// src/lib/ai/__tests__/narrativeGenerator.itemAcquisition.test.ts

import { NarrativeGenerator } from '../narrativeGenerator';
import { useInventoryStore } from '@/state/inventoryStore';
import { categorizeInventoryItemClient } from '@/lib/inventory/categorizeInventoryItemClient';
import type { AIClient } from '../types';

jest.mock('@/state/worldStore');
jest.mock('@/state/characterStore');
jest.mock('@/state/inventoryStore');
jest.mock('@/state/aiContextStore');
jest.mock('@/state/sessionStore');
jest.mock('@/lib/inventory/categorizeInventoryItemClient');

describe('NarrativeGenerator - Item Acquisition', () => {
  let generator: NarrativeGenerator;
  let mockClient: jest.Mocked<AIClient>;
  let mockAddItem: jest.Mock;

  beforeEach(() => {
    mockClient = {
      generateContent: jest.fn(),
    } as unknown as jest.Mocked<AIClient>;

    mockAddItem = jest.fn().mockReturnValue('item-123');

    (useInventoryStore as unknown as jest.Mock).mockReturnValue({
      addItem: mockAddItem,
    });

    (categorizeInventoryItemClient as jest.Mock).mockResolvedValue({
      categoryId: 'equipment',
      source: 'ai',
      confidence: 0.9,
    });

    generator = new NarrativeGenerator(mockClient);

    // Mock world and character stores
    const mockWorldStore = require('@/state/worldStore');
    mockWorldStore.useWorldStore.mockReturnValue({
      worlds: {
        'world-1': {
          id: 'world-1',
          name: 'Test World',
          description: 'A test world',
          genre: 'fantasy',
          attributes: [],
        },
      },
    });

    const mockCharacterStore = require('@/state/characterStore');
    mockCharacterStore.useCharacterStore.mockReturnValue({
      characters: {
        'char-1': {
          id: 'char-1',
          name: 'Hero',
          background: 'A brave adventurer',
          attributes: {},
          skills: [],
        },
      },
    });

    const mockSessionStore = require('@/state/sessionStore');
    mockSessionStore.useSessionStore.mockReturnValue({
      worldId: 'world-1',
    });

    const mockAiContextStore = require('@/state/aiContextStore');
    mockAiContextStore.useAiContextStore.mockReturnValue({
      buildContextForSession: jest.fn().mockReturnValue({
        goalContext: '',
        activeGoals: [],
      }),
    });
  });

  it('processes item acquisition when AI returns item metadata', async () => {
    mockClient.generateContent.mockResolvedValue({
      content: JSON.stringify({
        content: 'You discover a shimmering sword in the treasure chest.',
        metadata: {
          characterIds: ['char-1'],
          location: 'Dungeon',
          mood: 'mysterious',
          tags: ['exploration'],
          itemsAcquired: [
            {
              name: 'Shimmering Sword',
              description: 'A blade that glows with magical light',
              quantity: 1,
              acquisitionMethod: 'loot',
            },
          ],
        },
      }),
    });

    const result = await generator.generateSegment({
      worldId: 'world-1',
      sessionId: 'session-1',
      characterIds: ['char-1'],
      narrativeContext: {
        worldId: 'world-1',
        currentSceneId: 'scene-1',
        characterIds: ['char-1'],
        previousSegments: [],
        currentTags: [],
        sessionId: 'session-1',
      },
    });

    expect(result.content).toBe('You discover a shimmering sword in the treasure chest.');
    expect(mockAddItem).toHaveBeenCalledWith('char-1', expect.objectContaining({
      name: 'Shimmering Sword',
      description: 'A blade that glows with magical light',
      quantity: 1,
    }));
  });

  it('handles multiple items in single narrative response', async () => {
    mockClient.generateContent.mockResolvedValue({
      content: JSON.stringify({
        content: 'You find a sword and a shield in the armory.',
        metadata: {
          characterIds: ['char-1'],
          location: 'Armory',
          mood: 'neutral',
          tags: ['exploration'],
          itemsAcquired: [
            {
              name: 'Iron Sword',
              description: 'A sturdy blade',
              quantity: 1,
              acquisitionMethod: 'loot',
            },
            {
              name: 'Wooden Shield',
              description: 'Basic protection',
              quantity: 1,
              acquisitionMethod: 'loot',
            },
          ],
        },
      }),
    });

    await generator.generateSegment({
      worldId: 'world-1',
      sessionId: 'session-1',
      characterIds: ['char-1'],
      narrativeContext: {
        worldId: 'world-1',
        currentSceneId: 'scene-1',
        characterIds: ['char-1'],
        previousSegments: [],
        currentTags: [],
        sessionId: 'session-1',
      },
    });

    expect(mockAddItem).toHaveBeenCalledTimes(2);
  });

  it('generates narrative without item acquisition when AI does not mention items', async () => {
    mockClient.generateContent.mockResolvedValue({
      content: JSON.stringify({
        content: 'You explore the empty room.',
        metadata: {
          characterIds: ['char-1'],
          location: 'Empty Room',
          mood: 'neutral',
          tags: ['exploration'],
        },
      }),
    });

    await generator.generateSegment({
      worldId: 'world-1',
      sessionId: 'session-1',
      characterIds: ['char-1'],
      narrativeContext: {
        worldId: 'world-1',
        currentSceneId: 'scene-1',
        characterIds: ['char-1'],
        previousSegments: [],
        currentTags: [],
        sessionId: 'session-1',
      },
    });

    expect(mockAddItem).not.toHaveBeenCalled();
  });

  it('handles quantity correctly for stackable items', async () => {
    mockClient.generateContent.mockResolvedValue({
      content: JSON.stringify({
        content: 'You gather 5 healing potions from the shelf.',
        metadata: {
          characterIds: ['char-1'],
          location: 'Alchemy Shop',
          mood: 'neutral',
          tags: ['shopping'],
          itemsAcquired: [
            {
              name: 'Healing Potion',
              description: 'Restores health',
              quantity: 5,
              acquisitionMethod: 'purchase',
            },
          ],
        },
      }),
    });

    await generator.generateSegment({
      worldId: 'world-1',
      sessionId: 'session-1',
      characterIds: ['char-1'],
      narrativeContext: {
        worldId: 'world-1',
        currentSceneId: 'scene-1',
        characterIds: ['char-1'],
        previousSegments: [],
        currentTags: [],
        sessionId: 'session-1',
      },
    });

    expect(mockAddItem).toHaveBeenCalledWith('char-1', expect.objectContaining({
      quantity: 5,
    }));
  });
});
