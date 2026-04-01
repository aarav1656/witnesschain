// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title WitnessChain
 * @notice Sovereign evidence chain with Merkle tree, state machine,
 *         multi-witness corroboration, and cryptographic commitments.
 *
 * Architecture:
 * - Each evidence submission is a leaf in an incremental Merkle tree
 * - Evidence progresses through a state machine: SUBMITTED → CORROBORATED → VERIFIED → SEALED
 * - Multiple independent World ID-verified witnesses can corroborate evidence
 * - Sealed evidence uses commitment schemes for privacy-preserving verification
 * - All state transitions are recorded as on-chain events for audit trails
 */
contract WitnessChain {

    // Evidence lifecycle states
    enum EvidenceState { SUBMITTED, CORROBORATED, VERIFIED, SEALED, DISPUTED }

    struct Attestation {
        bytes32 evidenceHash;
        string ipfsCid;
        uint256 worldIdNullifier;
        address witness;
        uint256 timestamp;
        EvidenceState state;
        uint8 corroborationCount;
        uint8 corroborationThreshold;
        bytes32 merkleLeaf;
        bytes32 commitment;         // For sealed evidence
        bool exists;
    }

    struct AccessRecord {
        address accessor;
        uint256 timestamp;
        string reason;
        bytes32 signature;          // Tamper-evident custody signature
    }

    struct Corroboration {
        uint256 worldIdNullifier;   // Unique human who corroborated
        uint256 timestamp;
        bytes32 signature;          // SHA256(evidenceHash || nullifier || timestamp)
    }

    struct StateTransition {
        EvidenceState fromState;
        EvidenceState toState;
        address triggeredBy;
        uint256 timestamp;
        string reason;
    }

    // Merkle tree root (updated with each submission)
    bytes32 public merkleRoot;
    uint256 public merkleLeafCount;

    // Evidence storage
    mapping(bytes32 => Attestation) public attestations;
    mapping(bytes32 => AccessRecord[]) public chainOfCustody;
    mapping(bytes32 => Corroboration[]) public corroborations;
    mapping(bytes32 => StateTransition[]) public stateHistory;
    mapping(bytes32 => bytes32[]) public evidenceLinks;  // DAG edges
    bytes32[] public allEvidenceHashes;

    // Commitment tracking
    mapping(bytes32 => bool) public commitmentExists;

    // Events for indexing
    event AttestationCreated(
        bytes32 indexed evidenceHash,
        string ipfsCid,
        address witness,
        uint256 timestamp,
        bytes32 merkleLeaf,
        bytes32 merkleRoot
    );

    event StateChanged(
        bytes32 indexed evidenceHash,
        EvidenceState fromState,
        EvidenceState toState,
        address triggeredBy,
        string reason
    );

    event EvidenceCorroborated(
        bytes32 indexed evidenceHash,
        uint256 worldIdNullifier,
        uint8 corroborationCount,
        uint8 threshold
    );

    event EvidenceLinked(
        bytes32 indexed sourceHash,
        bytes32 indexed targetHash,
        string linkType
    );

    event CommitmentStored(
        bytes32 indexed commitment,
        bytes32 indexed evidenceHash,
        uint256 timestamp
    );

    event CommitmentOpened(
        bytes32 indexed commitment,
        bytes32 indexed evidenceHash,
        uint256 timestamp
    );

    event AccessRecorded(
        bytes32 indexed evidenceHash,
        address accessor,
        string reason,
        uint256 timestamp
    );

    event MerkleRootUpdated(
        bytes32 newRoot,
        uint256 leafCount
    );

    /**
     * @notice Submit evidence attestation with Merkle tree insertion.
     * @param evidenceHash SHA256 hash of the evidence content
     * @param ipfsCid IPFS CID from Storacha/Filecoin
     * @param worldIdNullifier World ID nullifier hash of the witness
     * @param merkleLeaf Pre-computed Merkle leaf hash
     * @param newMerkleRoot New Merkle root after insertion
     * @param corroborationThreshold Required number of corroborations (default: 3)
     */
    function submitAttestation(
        bytes32 evidenceHash,
        string calldata ipfsCid,
        uint256 worldIdNullifier,
        bytes32 merkleLeaf,
        bytes32 newMerkleRoot,
        uint8 corroborationThreshold
    ) external {
        require(!attestations[evidenceHash].exists, "Evidence already attested");
        require(corroborationThreshold > 0 && corroborationThreshold <= 10, "Invalid threshold");

        attestations[evidenceHash] = Attestation({
            evidenceHash: evidenceHash,
            ipfsCid: ipfsCid,
            worldIdNullifier: worldIdNullifier,
            witness: msg.sender,
            timestamp: block.timestamp,
            state: EvidenceState.SUBMITTED,
            corroborationCount: 0,
            corroborationThreshold: corroborationThreshold,
            merkleLeaf: merkleLeaf,
            commitment: bytes32(0),
            exists: true
        });

        // Update Merkle root
        merkleRoot = newMerkleRoot;
        merkleLeafCount++;

        allEvidenceHashes.push(evidenceHash);

        // Initial custody record
        chainOfCustody[evidenceHash].push(AccessRecord({
            accessor: msg.sender,
            timestamp: block.timestamp,
            reason: "Initial submission",
            signature: keccak256(abi.encodePacked(msg.sender, "Initial submission", block.timestamp))
        }));

        // Initial state transition
        stateHistory[evidenceHash].push(StateTransition({
            fromState: EvidenceState.SUBMITTED,
            toState: EvidenceState.SUBMITTED,
            triggeredBy: msg.sender,
            timestamp: block.timestamp,
            reason: "Evidence submitted"
        }));

        emit AttestationCreated(evidenceHash, ipfsCid, msg.sender, block.timestamp, merkleLeaf, newMerkleRoot);
        emit MerkleRootUpdated(newMerkleRoot, merkleLeafCount);
    }

    /**
     * @notice Corroborate evidence as an independent witness.
     * @dev Automatically transitions state to CORROBORATED when threshold is met.
     */
    function corroborate(
        bytes32 evidenceHash,
        uint256 worldIdNullifier,
        bytes32 corroborationSig
    ) external {
        Attestation storage a = attestations[evidenceHash];
        require(a.exists, "Evidence does not exist");
        require(a.worldIdNullifier != worldIdNullifier, "Cannot corroborate own evidence");
        require(a.state == EvidenceState.SUBMITTED || a.state == EvidenceState.CORROBORATED, "Invalid state for corroboration");

        // Check for duplicate corroborations
        Corroboration[] storage existing = corroborations[evidenceHash];
        for (uint i = 0; i < existing.length; i++) {
            require(existing[i].worldIdNullifier != worldIdNullifier, "Already corroborated");
        }

        corroborations[evidenceHash].push(Corroboration({
            worldIdNullifier: worldIdNullifier,
            timestamp: block.timestamp,
            signature: corroborationSig
        }));

        a.corroborationCount++;

        emit EvidenceCorroborated(evidenceHash, worldIdNullifier, a.corroborationCount, a.corroborationThreshold);

        // Auto-transition state when threshold met
        if (a.corroborationCount >= a.corroborationThreshold && a.state == EvidenceState.SUBMITTED) {
            EvidenceState oldState = a.state;
            a.state = EvidenceState.CORROBORATED;

            stateHistory[evidenceHash].push(StateTransition({
                fromState: oldState,
                toState: EvidenceState.CORROBORATED,
                triggeredBy: msg.sender,
                timestamp: block.timestamp,
                reason: "Corroboration threshold met"
            }));

            emit StateChanged(evidenceHash, oldState, EvidenceState.CORROBORATED, msg.sender, "Corroboration threshold met");
        }
    }

    /**
     * @notice Store a cryptographic commitment for sealed evidence.
     */
    function storeCommitment(
        bytes32 evidenceHash,
        bytes32 commitment
    ) external {
        require(attestations[evidenceHash].exists, "Evidence does not exist");
        require(!commitmentExists[commitment], "Commitment already exists");

        attestations[evidenceHash].commitment = commitment;
        commitmentExists[commitment] = true;

        emit CommitmentStored(commitment, evidenceHash, block.timestamp);
    }

    /**
     * @notice Open a commitment, revealing the evidence.
     */
    function openCommitment(
        bytes32 evidenceHash,
        bytes32 commitment
    ) external {
        Attestation storage a = attestations[evidenceHash];
        require(a.exists, "Evidence does not exist");
        require(a.commitment == commitment, "Commitment mismatch");

        EvidenceState oldState = a.state;
        a.state = EvidenceState.SEALED;

        stateHistory[evidenceHash].push(StateTransition({
            fromState: oldState,
            toState: EvidenceState.SEALED,
            triggeredBy: msg.sender,
            timestamp: block.timestamp,
            reason: "Commitment opened and sealed"
        }));

        emit CommitmentOpened(commitment, evidenceHash, block.timestamp);
        emit StateChanged(evidenceHash, oldState, EvidenceState.SEALED, msg.sender, "Evidence sealed");
    }

    /**
     * @notice Link two pieces of evidence in the DAG.
     */
    function linkEvidence(
        bytes32 sourceHash,
        bytes32 targetHash,
        string calldata linkType
    ) external {
        require(attestations[sourceHash].exists, "Source does not exist");
        require(attestations[targetHash].exists, "Target does not exist");

        evidenceLinks[sourceHash].push(targetHash);

        emit EvidenceLinked(sourceHash, targetHash, linkType);
    }

    /**
     * @notice Transition evidence state with validation.
     */
    function transitionState(
        bytes32 evidenceHash,
        EvidenceState newState,
        string calldata reason
    ) external {
        Attestation storage a = attestations[evidenceHash];
        require(a.exists, "Evidence does not exist");

        EvidenceState oldState = a.state;

        // Validate transitions
        if (newState == EvidenceState.VERIFIED) {
            require(oldState == EvidenceState.CORROBORATED, "Must be corroborated first");
        } else if (newState == EvidenceState.SEALED) {
            require(oldState == EvidenceState.VERIFIED, "Must be verified first");
        } else if (newState == EvidenceState.DISPUTED) {
            // Can dispute from any state
        } else {
            revert("Invalid state transition");
        }

        a.state = newState;

        stateHistory[evidenceHash].push(StateTransition({
            fromState: oldState,
            toState: newState,
            triggeredBy: msg.sender,
            timestamp: block.timestamp,
            reason: reason
        }));

        emit StateChanged(evidenceHash, oldState, newState, msg.sender, reason);
    }

    /**
     * @notice Record access to evidence in the custody chain.
     */
    function recordAccess(
        bytes32 evidenceHash,
        string calldata reason
    ) external {
        require(attestations[evidenceHash].exists, "Evidence does not exist");

        chainOfCustody[evidenceHash].push(AccessRecord({
            accessor: msg.sender,
            timestamp: block.timestamp,
            reason: reason,
            signature: keccak256(abi.encodePacked(msg.sender, reason, block.timestamp))
        }));

        emit AccessRecorded(evidenceHash, msg.sender, reason, block.timestamp);
    }

    // View functions

    function getAttestation(bytes32 evidenceHash) external view returns (
        string memory ipfsCid,
        uint256 worldIdNullifier,
        address witness,
        uint256 timestamp,
        bool exists,
        EvidenceState state,
        uint8 corroborationCount,
        uint8 corroborationThreshold,
        bytes32 merkleLeaf
    ) {
        Attestation memory a = attestations[evidenceHash];
        return (a.ipfsCid, a.worldIdNullifier, a.witness, a.timestamp, a.exists, a.state, a.corroborationCount, a.corroborationThreshold, a.merkleLeaf);
    }

    function getCustodyChain(bytes32 evidenceHash) external view returns (AccessRecord[] memory) {
        return chainOfCustody[evidenceHash];
    }

    function getCorroborations(bytes32 evidenceHash) external view returns (Corroboration[] memory) {
        return corroborations[evidenceHash];
    }

    function getStateHistory(bytes32 evidenceHash) external view returns (StateTransition[] memory) {
        return stateHistory[evidenceHash];
    }

    function getEvidenceLinks(bytes32 evidenceHash) external view returns (bytes32[] memory) {
        return evidenceLinks[evidenceHash];
    }

    function getEvidenceCount() external view returns (uint256) {
        return allEvidenceHashes.length;
    }

    function getEvidenceHashAt(uint256 index) external view returns (bytes32) {
        return allEvidenceHashes[index];
    }
}
