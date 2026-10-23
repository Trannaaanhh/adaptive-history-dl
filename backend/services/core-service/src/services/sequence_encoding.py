"""DKT encoding v1: right padding=0, latest-window truncation, causal targets.

Each question has one canonical historical topic (Question.topic_id), frozen by
the logger. No fabricated labels, vocabulary hashing, or model training here.
"""
import torch

ENCODING_VERSION = 1
MAPPING_VERSION = 1
PAD_INDEX = 0


def encode_batch(sequences, concept_mapping, sequence_length=200):
    if not isinstance(sequence_length, int) or sequence_length < 2:
        raise ValueError('sequence_length must be at least 2')
    if any(type(v) is not int or v <= PAD_INDEX for v in concept_mapping.values()):
        raise ValueError('Concept indices must be positive integers')
    if len(set(concept_mapping.values())) != len(concept_mapping):
        raise ValueError('Concept indices must be unique')
    shape = (len(sequences), sequence_length)
    concepts = torch.zeros(shape, dtype=torch.long)
    responses = torch.zeros(shape, dtype=torch.long)
    mask = torch.zeros(shape, dtype=torch.bool)
    lengths = torch.zeros(len(sequences), dtype=torch.long)
    for batch_index, sequence in enumerate(sequences):
        sequence = sequence[-sequence_length:]
        lengths[batch_index] = len(sequence)
        for step, (concept, response) in enumerate(sequence):
            if type(response) not in (bool, int) or response not in (0, 1):
                raise ValueError('Responses must be binary server-graded values')
            concepts[batch_index, step] = concept_mapping[str(concept)]
            responses[batch_index, step] = int(response)
            mask[batch_index, step] = True
    # Prediction at t+1 uses only (c_t,r_t), never r_(t+1) in inputs.
    return {
        'concept_ids': concepts, 'responses': responses, 'mask': mask,
        'sequence_lengths': lengths,
        'input_concept_ids': concepts[:, :-1].clone(),
        'input_responses': responses[:, :-1].clone(),
        'target_concept_ids': concepts[:, 1:].clone(),
        'target_responses': responses[:, 1:].clone(),
        'prediction_mask': mask[:, :-1] & mask[:, 1:],
    }
